import { useEffect, useRef, useState } from 'react';
import { photoKey, readLocalPortrait, type PortraitSlot } from './characterAppearance';

const slots = [
  {id:'portrait', label:'Profilový portrét'},
  {id:'front', label:'Reference zepředu'},
  {id:'profile', label:'Reference z profilu'},
  {id:'three-quarter', label:'Reference ze tří čtvrtin'},
] as const;
async function preparePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Vyber JPEG, PNG nebo WebP do 12 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1440 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Fotografii se nepodařilo zpracovat.');
    context.fillStyle = '#171218';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const preview = new Image();
    preview.src = canvas.toDataURL('image/jpeg', .9);
    await preview.decode();
    return preview;
  } finally { image.close(); }
}

type Crop = { x: number; y: number; zoom: number };
const centered: Crop = { x: 50, y: 50, zoom: 1 };

function CropEditor({ photo, onSave, onCancel }: {
  photo: { slot: PortraitSlot; image: HTMLImageElement }; onSave: (value: string) => void; onCancel: () => void;
}) {
  const [crop, setCrop] = useState(centered);
  const preview = useRef<HTMLCanvasElement>(null);
  const ratio = photo.slot === 'portrait' ? 2 / 3 : 4 / 5;
  const { naturalWidth, naturalHeight } = photo.image;
  const baseWidth = Math.min(naturalWidth, naturalHeight * ratio);
  const cropWidth = baseWidth / crop.zoom;
  const cropHeight = cropWidth / ratio;
  const offsetX = (naturalWidth - cropWidth) * crop.x / 100;
  const offsetY = (naturalHeight - cropHeight) * crop.y / 100;
  const outputWidth = Math.min(Math.round(864 * ratio), Math.ceil(cropWidth));
  const outputHeight = Math.round(outputWidth / ratio);

  useEffect(() => {
    const canvas = preview.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.drawImage(photo.image, offsetX, offsetY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  }, [photo.image, offsetX, offsetY, cropWidth, cropHeight, outputWidth, outputHeight]);

  return <section className="ascension-photo-editor" aria-label="Ořez fotografie">
    <canvas ref={preview} width={outputWidth} height={outputHeight} role="img" aria-label="Náhled výřezu" />
    <div>
      <label>Přiblížení výřezu<input type="range" min="1" max="3" step=".05" value={crop.zoom}
        onChange={event => setCrop({...crop, zoom:event.target.valueAsNumber})}/></label>
      <label>Vodorovné zarovnání<input type="range" min="0" max="100" value={crop.x}
        disabled={naturalWidth - cropWidth < 1} onChange={event => setCrop({...crop, x:event.target.valueAsNumber})}/></label>
      <label>Svislé zarovnání<input type="range" min="0" max="100" value={crop.y}
        disabled={naturalHeight - cropHeight < 1} onChange={event => setCrop({...crop, y:event.target.valueAsNumber})}/></label>
      <div className="ascension-viewer-toolbar">
        <button type="button" onClick={() => setCrop(centered)}>Vycentrovat</button>
        <button type="button" onClick={() => {
          const value = preview.current?.toDataURL('image/jpeg', .86);
          if (value) onSave(value);
        }}>Uložit výřez</button>
        <button type="button" onClick={onCancel}>Zrušit ořez</button>
      </div>
    </div>
  </section>;
}

export default function LocalPortrait({ owner, onPortraitChange }: { owner: string; onPortraitChange: (value?: string) => void }) {
  const [images, setImages] = useState(() => Object.fromEntries(slots.map(({id}) => [id, readLocalPortrait(owner, id)])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<{ slot: PortraitSlot; image: HTMLImageElement }>();

  function apply(slot: PortraitSlot, value?: string) {
    if (value) localStorage.setItem(photoKey(owner, slot), value);
    else localStorage.removeItem(photoKey(owner, slot));
    setImages(current => ({...current, [slot]:value}));
    if (slot === 'portrait') onPortraitChange(value);
  }

  async function importPhoto(slot: PortraitSlot, file: File) {
    setBusy(true);
    setError('');
    try { setPhoto({ slot, image: await preparePhoto(file) }); }
    catch { setError('Fotografii se nepodařilo otevřít. Zkontroluj formát JPEG, PNG nebo WebP a velikost do 12 MB.'); }
    finally { setBusy(false); }
  }

  return <details>
    <summary>Lokální portrét a referenční fotografie</summary>
    <p>Fotografie zůstávají v tomto prohlížeči. Profilový portrét se zobrazí na přehledu. Reference slouží k ruční úpravě vzhledu.</p>
    <div className="ascension-photo-slots">
      {slots.map(({id,label}) => <div key={id}>
        <label>{label}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || !!photo} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importPhoto(id, file);
        }} /></label>
        {images[id] && <>
          <img src={images[id]} alt={label} width="100" />
          <button type="button" disabled={busy || !!photo} onClick={() => {
            setError('');
            try { apply(id); } catch { setError('Fotografii se nepodařilo odebrat.'); }
          }}>Odebrat {label.toLocaleLowerCase('cs')}</button>
        </>}
      </div>)}
    </div>
    {photo && <CropEditor photo={photo} onCancel={() => { setError(''); setPhoto(undefined); }}
      onSave={value => {
        setError('');
        try { apply(photo.slot, value); setPhoto(undefined); }
        catch { setError('Fotografii se nepodařilo uložit. Zkontroluj dostupné místo v prohlížeči.'); }
      }}/>}
    {error && <p role="alert">{error}</p>}
  </details>;
}

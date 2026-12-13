import { useState } from 'react';

const slots = [
  {id:'portrait', label:'Profilový portrét'},
  {id:'front', label:'Reference zepředu'},
  {id:'profile', label:'Reference z profilu'},
  {id:'three-quarter', label:'Reference ze tří čtvrtin'},
] as const;
type Slot = typeof slots[number]['id'];
const keyFor = (owner: string, slot: Slot) => `forge-appearance-photo:${owner}:${slot}`;

export function readLocalPortrait(owner: string, slot: Slot = 'portrait') {
  try {
    const data = localStorage.getItem(keyFor(owner, slot));
    return data?.startsWith('data:image/jpeg;base64,') ? data : undefined;
  } catch { return undefined; }
}

async function resizePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Vyber JPEG, PNG nebo WebP do 12 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 960 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Fotografii se nepodařilo zpracovat.');
    context.fillStyle = '#171218';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .83);
  } finally { image.close(); }
}

export default function LocalPortrait({ owner, onPortraitChange }: { owner: string; onPortraitChange: (value?: string) => void }) {
  const [images, setImages] = useState(() => Object.fromEntries(slots.map(({id}) => [id, readLocalPortrait(owner, id)])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function apply(slot: Slot, value?: string) {
    if (value) localStorage.setItem(keyFor(owner, slot), value);
    else localStorage.removeItem(keyFor(owner, slot));
    setImages(current => ({...current, [slot]:value}));
    if (slot === 'portrait') onPortraitChange(value);
  }

  async function importPhoto(slot: Slot, file: File) {
    setBusy(true);
    setError('');
    try { apply(slot, await resizePhoto(file)); }
    catch { setError('Fotografii se nepodařilo uložit. Zkontroluj formát JPEG, PNG nebo WebP, velikost do 12 MB a dostupné místo v prohlížeči.'); }
    finally { setBusy(false); }
  }

  return <details>
    <summary>Lokální portrét a referenční fotografie</summary>
    <p>Fotografie zůstávají v tomto prohlížeči. Profilový portrét se zobrazí na přehledu. Reference slouží k ruční úpravě vzhledu.</p>
    <div className="ascension-options">
      {slots.map(({id,label}) => <div key={id}>
        <label>{label}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importPhoto(id, file);
        }} /></label>
        {images[id] && <>
          <img src={images[id]} alt={label} width="100" />
          <button type="button" disabled={busy} onClick={() => {
            setError('');
            try { apply(id); } catch { setError('Fotografii se nepodařilo odebrat.'); }
          }}>Odebrat {label.toLocaleLowerCase('cs')}</button>
        </>}
      </div>)}
    </div>
    {error && <p role="alert">{error}</p>}
  </details>;
}

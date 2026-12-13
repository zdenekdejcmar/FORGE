import { useEffect, useRef } from 'react';
import { DirectionalLight, HemisphereLight, Mesh, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { forgeRig, type Appearance, type Loadout, type Stance } from './characterRig';

export type CameraAction = 'left' | 'right' | 'near' | 'far' | 'reset';
type Props = { appearance: Appearance; loadout: Loadout; stance: Stance; quality: 'low' | 'medium' | 'high';
  motion: boolean; action: { kind: CameraAction; revision: number } | null; onUnavailable: () => void };

export default function CharacterScene(props: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const sceneUpdate = useRef<(value: Props) => void>();
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
    sceneUpdate.current?.(props);
  }, [props]);

  useEffect(() => {
    const host = mount.current!;
    let renderer: WebGLRenderer;
    try { renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); }
    catch { latest.current.onUnavailable(); return; }
    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, .1, 25);
    camera.position.set(1.7, 1.65, 4.7);
    const model = forgeRig();
    scene.add(model.root, new HemisphereLight('#ffe3bc', '#322449', 2.1));
    const light = new DirectionalLight('#ffe0b0', 2.7);
    light.position.set(3, 5, 3);
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    scene.add(light);
    const rim = new DirectionalLight('#a982e7', 1.4);
    rim.position.set(-2, 2, -3);
    scene.add(rim);

    const canvas = renderer.domElement;
    canvas.setAttribute('aria-label', 'Interaktivní trojrozměrná postava');
    canvas.setAttribute('role', 'img');
    host.appendChild(canvas);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 1.35, 0);
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 7;
    controls.minPolarAngle = .35;
    controls.maxPolarAngle = Math.PI * .56;
    controls.update();
    controls.saveState();

    let visible = true;
    let appliedAction: Props['action'] = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const render = () => renderer.render(scene, camera);
    function resize() {
      const {clientWidth, clientHeight} = host;
      if (!clientWidth || !clientHeight) return;
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(clientWidth, clientHeight, false);
      render();
    }
    function animate() {
      const enabled = latest.current.motion && !reduced.matches && visible && !document.hidden;
      renderer.setAnimationLoop(enabled ? time => { model.animate(time / 1000, latest.current.stance); render(); } : null);
      if (!enabled) render();
    }
    sceneUpdate.current = value => {
      model.setAppearance(value.appearance);
      model.setLoadout(value.loadout);
      model.animate(0, value.stance);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, value.quality === 'high' ? 2 : value.quality === 'medium' ? 1.4 : 1));
      renderer.shadowMap.enabled = value.quality === 'high';
      if (value.action && value.action !== appliedAction) {
        const { kind } = value.action;
        if (kind === 'reset') { model.root.rotation.y = 0; controls.reset(); }
        else if (kind === 'left' || kind === 'right') model.root.rotation.y += kind === 'left' ? -.35 : .35;
        else {
          const offset = camera.position.clone().sub(controls.target);
          const distance = Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * (kind === 'near' ? .85 : 1.17)));
          camera.position.copy(controls.target).add(offset.setLength(distance));
          controls.update();
        }
        appliedAction = value.action;
      }
      resize();
      animate();
    };
    const size = new ResizeObserver(resize);
    size.observe(host);
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; animate(); });
    intersection.observe(host);
    const contextLost = () => latest.current.onUnavailable();
    canvas.addEventListener('webglcontextlost', contextLost);
    controls.addEventListener('change', render);
    reduced.addEventListener('change', animate);
    document.addEventListener('visibilitychange', animate);
    sceneUpdate.current(latest.current);
    return () => {
      sceneUpdate.current = undefined;
      renderer.setAnimationLoop(null);
      canvas.removeEventListener('webglcontextlost', contextLost);
      document.removeEventListener('visibilitychange', animate);
      reduced.removeEventListener('change', animate);
      size.disconnect();
      intersection.disconnect();
      controls.dispose();
      const resources = new Set<{dispose: () => void}>();
      scene.traverse(object => {
        if (object instanceof Mesh) {
          resources.add(object.geometry);
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) resources.add(material);
        }
      });
      resources.forEach(resource => resource.dispose());
      light.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return <div ref={mount} className="ascension-canvas" />;
}

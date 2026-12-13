import { useEffect, useRef } from 'react';
import { DirectionalLight, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { forgeRig, type Appearance, type Loadout, type Stance } from './characterRig';

export type CameraAction = 'left' | 'right' | 'near' | 'far' | 'face' | 'reset';
export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type CharacterSceneProps = { appearance: Appearance; loadout: Loadout; stance: Stance; quality: GraphicsQuality;
  motion: boolean; action: { kind: CameraAction; revision: number } | null; onUnavailable: () => void };
const profiles = {
  low: { pixelRatio:1, frameInterval:1000 / 24, shadows:false },
  medium: { pixelRatio:1.35, frameInterval:1000 / 36, shadows:false },
  high: { pixelRatio:1.8, frameInterval:0, shadows:true },
};

export default function CharacterScene(props: CharacterSceneProps) {
  const mount = useRef<HTMLDivElement>(null);
  const sceneUpdate = useRef<(value: CharacterSceneProps) => void>();
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
    sceneUpdate.current?.(props);
  }, [props]);

  useEffect(() => {
    const host = mount.current!;
    let renderer: WebGLRenderer;
    try { renderer = new WebGLRenderer({ alpha: true, powerPreference: 'low-power' }); }
    catch { latest.current.onUnavailable(); return; }
    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, .1, 25);
    camera.position.set(1.35, 1.58, 4.75);
    const model = forgeRig();
    scene.add(model.root, new HemisphereLight('#fff0d6', '#403348', 1.65));
    const light = new DirectionalLight('#ffddad', 3.2);
    light.position.set(3.1, 4.1, 2.4);
    light.target.position.set(0,1.15,0);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.left = -1.6;
    light.shadow.camera.right = 1.6;
    light.shadow.camera.top = 1.7;
    light.shadow.camera.bottom = -1.4;
    light.shadow.normalBias = .018;
    renderer.shadowMap.type = PCFShadowMap;
    scene.add(light,light.target);
    const rim = new DirectionalLight('#897fbf', 2.05);
    rim.position.set(-2, 2.4, -3);
    const fill = new DirectionalLight('#cdbbe3', .55);
    fill.position.set(-2,1.4,3);
    scene.add(rim,fill);

    const canvas = renderer.domElement;
    canvas.setAttribute('aria-label', 'Interaktivní trojrozměrná postava');
    canvas.setAttribute('role', 'img');
    host.appendChild(canvas);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 1.27, 0);
    controls.enablePan = false;
    controls.minDistance = 1.25;
    controls.maxDistance = 7;
    controls.minPolarAngle = .35;
    controls.maxPolarAngle = Math.PI * .56;
    controls.update();
    controls.saveState();

    let visible = true;
    let appliedAction: CharacterSceneProps['action'] = null;
    let lastFrame: number | undefined;
    let quality: Exclude<GraphicsQuality,'auto'> = 'low';
    const constrained = window.matchMedia('(pointer: coarse)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const render = () => renderer.render(scene, camera);
    function resize() {
      const {clientWidth, clientHeight} = host;
      if (!clientWidth || !clientHeight) return;
      quality = latest.current.quality === 'auto' ? (clientWidth < 440 || constrained.matches ? 'low' : 'medium') : latest.current.quality;
      const profile = profiles[quality];
      const pixelRatio = Math.min(window.devicePixelRatio || 1, profile.pixelRatio);
      if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
      renderer.shadowMap.enabled = profile.shadows;
      canvas.dataset.quality = quality;
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
      if (canvas.width !== Math.floor(clientWidth * pixelRatio) || canvas.height !== Math.floor(clientHeight * pixelRatio)) {
        renderer.setSize(clientWidth, clientHeight, false);
      }
      render();
    }
    function animate() {
      const enabled = latest.current.motion && !reduced.matches && visible && !document.hidden;
      lastFrame = undefined;
      renderer.setAnimationLoop(enabled ? time => {
        if (lastFrame !== undefined && time - lastFrame < profiles[quality].frameInterval - 2) return;
        lastFrame = time;
        model.animate(time / 1000, latest.current.stance);
        render();
      } : null);
      if (!enabled && visible && !document.hidden) render();
    }
    sceneUpdate.current = value => {
      model.setAppearance(value.appearance);
      model.setLoadout(value.loadout);
      model.animate(0, value.stance);
      if (value.action && value.action !== appliedAction) {
        const { kind } = value.action;
        if (kind === 'reset') { model.root.rotation.y = 0; controls.reset(); }
        else if (kind === 'left' || kind === 'right') model.root.rotation.y += kind === 'left' ? -.35 : .35;
        else if (kind === 'face') {
          const eyeLine = 2.37 * value.appearance.stature;
          controls.target.set(0, eyeLine, .03);
          camera.position.set(.32,eyeLine + .04,1.42);
          controls.update();
        } else {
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
    constrained.addEventListener('change', resize);
    document.addEventListener('visibilitychange', animate);
    sceneUpdate.current(latest.current);
    return () => {
      sceneUpdate.current = undefined;
      renderer.setAnimationLoop(null);
      canvas.removeEventListener('webglcontextlost', contextLost);
      document.removeEventListener('visibilitychange', animate);
      reduced.removeEventListener('change', animate);
      constrained.removeEventListener('change', resize);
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

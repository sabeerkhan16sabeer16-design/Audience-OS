import { ThreeViewport } from '../three/ThreeViewport';
import { buildHeroOrbScene } from '../three/scenes';

export function HeroOrb() {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none opacity-35"
      aria-hidden="true"
    >
      <ThreeViewport
        buildScene={buildHeroOrbScene}
        cameraPosition={[0, 0, 9]}
        fov={50}
        interactive={false}
        autoRotate={false}
        fallbackTitle="AudienceOS Background"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#070d1f]/50 via-[#09122b]/65 to-[#0c1736]/92" />
    </div>
  );
}

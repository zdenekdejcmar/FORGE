import { describe, expect, it } from 'vitest';
import { forgeRig, initialAppearance } from './characterRig';

describe('the procedural character', () => {
  it('displays the matching owned attachments and leaves inactive attachments hidden', () => {
    const rig = forgeRig();
    const necklace = rig.root.getObjectByName('forge-warden');
    const shield = rig.root.getObjectByName('forged-shield');
    const sigil = rig.root.getObjectByName('boss-victory-sigil');
    const companion = rig.root.getObjectByName('obsidian-whelp');
    rig.setLoadout({ necklace:true, shield:false, companion:true, aura:false });
    expect([necklace?.visible,shield?.visible,companion?.visible]).toEqual([true,false,true]);
    rig.setLoadout({ necklace:false, shield:true, companion:false, aura:false });
    expect([necklace?.visible,shield?.visible,companion?.visible]).toEqual([false,true,false]);
    expect(sigil?.visible).toBe(false);
    rig.setLoadout({ necklace:false, shield:false, sigil:true, companion:false, aura:false });
    expect([shield?.visible,sigil?.visible]).toEqual([false,true]);
    rig.setLoadout({ necklace:false, shield:true, companion:false, aura:false });
    expect([shield?.visible,sigil?.visible]).toEqual([true,false]);
  });

  it('applies body proportion and animates the cloak with bounded morph weights', () => {
    const rig = forgeRig();
    rig.setAppearance({...initialAppearance, stature:1.13, hairStyle:'long'});
    expect(rig.root.scale.y).toBe(1.13);
    const cloak = rig.root.getObjectByName('draped-cloak');
    expect(cloak).toBeDefined();
    if (!cloak || !('morphTargetInfluences' in cloak)) throw new Error('Expected the cloak morph');
    const weights = cloak.morphTargetInfluences as number[];
    rig.animate(0,'idle');
    const atRest = weights[0];
    rig.animate(1,'idle');
    expect(weights[0]).not.toBe(atRest);
    expect(weights[0]).toBeGreaterThanOrEqual(0);
    expect(weights[0]).toBeLessThanOrEqual(1);
  });
});

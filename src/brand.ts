/**
 * Rebrand here. Name, tagline and 3D machine colours live in this file.
 * UI colours and fonts are CSS variables at the top of `src/index.css`.
 */
export const BRAND = {
  /** In the header, set in capitals. */
  name: { en: 'Espresso Lab', hi: 'एस्प्रेसो लैब' },
  /** The home headline, in two lines. */
  headline: { en: ['Small barista.', 'Serious coffee.'], hi: ['छोटा बरिस्ता।', 'ज़बरदस्त कॉफ़ी।'] },
  /** Engraved on the 3D machine. Keep it short; Latin script reads best. */
  machinePlate: 'ESPRESSO LAB',
  /** Prefix for everything saved in localStorage. */
  storageKey: 'espresso-lab',
  scene: {
    machineBody: '#23252a',
    machineTrim: '#a98a5c',
    wood: '#5a3a24',
  },
} as const;

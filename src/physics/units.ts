// Internal unit system: length in au, mass in solar masses, time in years.
// Every displayed quantity converts out of these three.

export const AU_IN_M = 1.495978707e11
export const YR_IN_S = 3.15576e7 // Julian year, 365.25 d
export const DAY_IN_S = 86400
export const DAYS_PER_YR = YR_IN_S / DAY_IN_S
export const MSUN_IN_KG = 1.98892e30
export const KM_IN_AU = 1 / (AU_IN_M / 1000)

/** G in au³·M☉⁻¹·yr⁻². Exactly 4π² when a 1 au circular orbit takes 1 yr. */
export const G_AU = 4 * Math.PI * Math.PI

/** 1 au/yr expressed in m·s⁻¹. */
export const AU_PER_YR_IN_MS = AU_IN_M / YR_IN_S

export const C_IN_AU_PER_YR = 299792458 / AU_PER_YR_IN_MS

export const auPerYrToMs = (v: number) => v * AU_PER_YR_IN_MS
export const msToAuPerYr = (v: number) => v / AU_PER_YR_IN_MS
export const msunToKg = (m: number) => m * MSUN_IN_KG
export const kgToMsun = (m: number) => m / MSUN_IN_KG
export const auToKm = (r: number) => (r * AU_IN_M) / 1000
export const kmToAu = (r: number) => (r * 1000) / AU_IN_M
export const yrToDays = (t: number) => t * DAYS_PER_YR

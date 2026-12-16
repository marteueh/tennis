/**
 * Nomi italiani dei codici paese a tre lettere usati nell'archivio
 * (codici del circuito ATP / CIO, non ISO: GER, SUI, NED, RSA…).
 * Per un codice non in elenco si mostra il codice stesso.
 */
export const PAESI: Record<string, string> = {
  ALG: 'Algeria', ARG: 'Argentina', ARM: 'Armenia', AUS: 'Australia', AUT: 'Austria',
  BAH: 'Bahamas', BEL: 'Belgio', BLR: 'Bielorussia', BOL: 'Bolivia', BRA: 'Brasile',
  BUL: 'Bulgaria', CAN: 'Canada', CHI: 'Cile', COL: 'Colombia', CRC: 'Costa Rica',
  CRO: 'Croazia', CUB: 'Cuba', CZE: 'Repubblica Ceca', DEN: 'Danimarca', ECU: 'Ecuador',
  EGY: 'Egitto', ESP: 'Spagna', FIN: 'Finlandia', FRA: 'Francia', GBR: 'Gran Bretagna',
  GEO: 'Georgia', GER: 'Germania', GRE: 'Grecia', HAI: 'Haiti', HKG: 'Hong Kong',
  HUN: 'Ungheria', IND: 'India', IRI: 'Iran', IRL: 'Irlanda', ISR: 'Israele',
  ITA: 'Italia', JPN: 'Giappone', KAZ: 'Kazakistan', KEN: 'Kenya', KOR: 'Corea del Sud',
  MAR: 'Marocco', MEX: 'Messico', MON: 'Monaco', NED: 'Paesi Bassi', NGR: 'Nigeria',
  NOR: 'Norvegia', NZL: 'Nuova Zelanda', PAR: 'Paraguay', PER: 'Perù', PHI: 'Filippine',
  POL: 'Polonia', POR: 'Portogallo', PUR: 'Porto Rico', ROU: 'Romania', RSA: 'Sudafrica',
  RUS: 'Russia', SEN: 'Senegal', SRB: 'Serbia', SUI: 'Svizzera', SVK: 'Slovacchia',
  SWE: 'Svezia', THA: 'Thailandia', UKR: 'Ucraina', URU: 'Uruguay', USA: 'Stati Uniti',
  UZB: 'Uzbekistan', VEN: 'Venezuela', YUG: 'Jugoslavia', ZIM: 'Zimbabwe',
}

export const nomePaese = (codice: string | null | undefined) =>
  codice ? PAESI[codice] ?? codice : ''

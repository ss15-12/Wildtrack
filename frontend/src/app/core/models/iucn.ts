/**
 * IUCN Red List categories.
 * Codes are the official abbreviations; descriptions are our own short summaries.
 */
export type IucnStatus = 'EX' | 'EW' | 'CR' | 'EN' | 'VU' | 'NT' | 'LC' | 'DD' | 'NE';

export interface IucnStatusInfo {
  code: IucnStatus;
  label: string;
  description: string;
  /** IUCN counts CR, EN and VU together as "threatened" */
  threatened: boolean;
}

export const IUCN_STATUSES: Record<IucnStatus, IucnStatusInfo> = {
  EX: { code: 'EX', label: 'Extinct', threatened: false,
        description: 'No reasonable doubt that the last individual has died.' },
  EW: { code: 'EW', label: 'Extinct in the Wild', threatened: false,
        description: 'Survives only in captivity or outside its natural range.' },
  CR: { code: 'CR', label: 'Critically Endangered', threatened: true,
        description: 'Facing an extremely high risk of extinction in the wild.' },
  EN: { code: 'EN', label: 'Endangered', threatened: true,
        description: 'Facing a very high risk of extinction in the wild.' },
  VU: { code: 'VU', label: 'Vulnerable', threatened: true,
        description: 'Facing a high risk of extinction in the wild.' },
  NT: { code: 'NT', label: 'Near Threatened', threatened: false,
        description: 'Close to qualifying for a threatened category.' },
  LC: { code: 'LC', label: 'Least Concern', threatened: false,
        description: 'Widespread and abundant; lowest risk.' },
  DD: { code: 'DD', label: 'Data Deficient', threatened: false,
        description: 'Not enough information to assess extinction risk.' },
  NE: { code: 'NE', label: 'Not Evaluated', threatened: false,
        description: 'Not yet assessed against the IUCN criteria.' },
};
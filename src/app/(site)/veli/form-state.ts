export type VeliFormState = {
  error: string | null;
  /** Hata sonrası formun yeniden doldurulması için; şifre asla geri gönderilmez. */
  values?: { firstName: string; lastName: string; phone: string };
};

export const initialVeliFormState: VeliFormState = { error: null };

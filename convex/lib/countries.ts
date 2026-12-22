// The countries a company can be in, and the phone country code each one adds
// to numbers written without one. Mexico first, then the rest of the Americas
// in alphabetical order.

export type Country = {
  /** ISO 3166-1 alpha-2: "MX". */
  code: string;
  name: string;
  /** Digits only, no "+": "52". */
  dial: string;
};

export const DEFAULT_COUNTRY = "MX";

export const COUNTRIES: readonly Country[] = [
  { code: "MX", name: "México", dial: "52" },
  { code: "AG", name: "Antigua y Barbuda", dial: "1" },
  { code: "AR", name: "Argentina", dial: "54" },
  { code: "BS", name: "Bahamas", dial: "1" },
  { code: "BB", name: "Barbados", dial: "1" },
  { code: "BZ", name: "Belice", dial: "501" },
  { code: "BO", name: "Bolivia", dial: "591" },
  { code: "BR", name: "Brasil", dial: "55" },
  { code: "CA", name: "Canadá", dial: "1" },
  { code: "CL", name: "Chile", dial: "56" },
  { code: "CO", name: "Colombia", dial: "57" },
  { code: "CR", name: "Costa Rica", dial: "506" },
  { code: "CU", name: "Cuba", dial: "53" },
  { code: "DM", name: "Dominica", dial: "1" },
  { code: "EC", name: "Ecuador", dial: "593" },
  { code: "SV", name: "El Salvador", dial: "503" },
  { code: "US", name: "Estados Unidos", dial: "1" },
  { code: "GD", name: "Granada", dial: "1" },
  { code: "GT", name: "Guatemala", dial: "502" },
  { code: "GY", name: "Guyana", dial: "592" },
  { code: "HT", name: "Haití", dial: "509" },
  { code: "HN", name: "Honduras", dial: "504" },
  { code: "JM", name: "Jamaica", dial: "1" },
  { code: "NI", name: "Nicaragua", dial: "505" },
  { code: "PA", name: "Panamá", dial: "507" },
  { code: "PY", name: "Paraguay", dial: "595" },
  { code: "PE", name: "Perú", dial: "51" },
  { code: "PR", name: "Puerto Rico", dial: "1" },
  { code: "DO", name: "República Dominicana", dial: "1" },
  { code: "KN", name: "San Cristóbal y Nieves", dial: "1" },
  { code: "VC", name: "San Vicente y las Granadinas", dial: "1" },
  { code: "LC", name: "Santa Lucía", dial: "1" },
  { code: "SR", name: "Surinam", dial: "597" },
  { code: "TT", name: "Trinidad y Tobago", dial: "1" },
  { code: "UY", name: "Uruguay", dial: "598" },
  { code: "VE", name: "Venezuela", dial: "58" },
];

export function countryByCode(code: string): Country | undefined {
  const wanted = code.trim().toUpperCase();
  return COUNTRIES.find((country) => country.code === wanted);
}

/**
 * The country of a phone country code ("52" -> México), for companies saved
 * before they had one. Several countries share "1": it is taken as the United States.
 */
export function countryForDialCode(dial: string): Country | undefined {
  const digits = dial.replace(/[\s+]/g, "");
  if (digits === "1") return countryByCode("US");
  return COUNTRIES.find((country) => country.dial === digits);
}

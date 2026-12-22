import { COUNTRIES } from "../../convex/lib/countries";

/** The company's country, as its ISO code ("MX"). Each option shows its phone code. */
export function CountrySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (country: string) => void;
}) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {COUNTRIES.map(({ code, name, dial }) => (
        <option key={code} value={code}>
          {name} (+{dial})
        </option>
      ))}
    </select>
  );
}

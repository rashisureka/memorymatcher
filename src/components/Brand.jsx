import { Link } from "react-router-dom";
import { Orbit } from "lucide-react";

export default function Brand({ compact = false }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Match Memory home">
      <span className="brand-mark"><Orbit size={19} strokeWidth={2.5} /></span>
      {!compact && (
        <span className="font-display text-[13px] font-bold tracking-[0.17em] text-white">
          MATCH<span className="text-lime"> MEMORY</span>
        </span>
      )}
    </Link>
  );
}

import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function FeatureCard({ to, icon: Icon, title, description, label = "EXPLORE" }) {
  return (
    <Link to={to} className="feature-card group">
      <div className="mb-6 flex items-start justify-between">
        <div className="feature-icon"><Icon size={19} /></div>
        <ArrowUpRight className="text-white/35 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-lime" size={18} />
      </div>
      <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
      <p className="mt-5 text-[10px] font-bold tracking-[0.16em] text-lime">{label}</p>
    </Link>
  );
}

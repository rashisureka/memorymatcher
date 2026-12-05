import { Link } from "react-router-dom";
import { ArrowUpRight, LoaderCircle } from "lucide-react";

export default function Button({ children, to, onClick, variant = "primary", icon = true, loading = false, disabled = false, className = "", type = "button" }) {
  const classes = `button button-${variant} ${className}`;
  const content = <>{loading ? <LoaderCircle size={16} className="animate-spin" /> : children}{icon && !loading && <ArrowUpRight size={16} />}</>;
  if (to) return <Link to={to} className={classes}>{content}</Link>;
  return <button type={type} onClick={onClick} disabled={disabled || loading} className={classes}>{content}</button>;
}

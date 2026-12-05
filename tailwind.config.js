/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#090c0a",
        panel: "#111613",
        elevated: "#171e19",
        lime: "#c5ff54",
        muted: "#8b948d",
      },
      fontFamily: {
        sans: ["DM Sans", "sans-serif"],
        display: ["Space Grotesk", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 42px rgba(197, 255, 84, 0.12)",
      },
    },
  },
  plugins: [],
};

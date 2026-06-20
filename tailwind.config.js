/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary:   "#6C63FF",
        secondary: "#FF6584",
        accent:    "#43E97B",
        warning:   "#FFD93D",
        danger:    "#FF4757",
        dark:      "#1A1A2E",
        card:      "#16213E",
        surface:   "#0F3460",
      },
      fontFamily: {
        game: ["'Fredoka One'", "cursive"],
        body: ["'Nunito'", "sans-serif"],
      },
      animation: {
        "bounce-slow": "bounce 2s infinite",
        "pulse-fast":  "pulse 0.8s infinite",
        "spin-slow":   "spin 3s linear infinite",
      },
    },
  },
  plugins: [],
};

import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        souk: {
          50: "#fef7ed",
          100: "#fdebd1",
          200: "#f8d4a6",
          500: "#e07b39",
          600: "#c5621e",
          700: "#9c4915",
          900: "#5a2a0d",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;

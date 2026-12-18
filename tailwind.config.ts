import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'page-margin': '24px',
      },
      fontFamily: {
        'display': ['"Lato"', 'sans-serif'],
        'headline': ['"Lato"', 'sans-serif'],
        'title': ['"Lato"', 'sans-serif'],
        'body': ['"Manrope"', 'sans-serif'],
        'label': ['"Manrope"', 'sans-serif'],
        'mono': ['"Source Code Pro"', 'monospace'],
      },
      fontSize: {
        'display-md': ['36px', { lineHeight: '42px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-md-mobile': ['28px', { lineHeight: '34px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-lg': ['24px', { lineHeight: '30px', letterSpacing: '-0.3px', fontWeight: '700' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'title-sm': ['15px', { lineHeight: '20px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '500' }],
        'body-sm': ['12px', { lineHeight: '16px', letterSpacing: '0px', fontWeight: '500' }],
        'label-lg': ['13px', { lineHeight: '18px', letterSpacing: '0.1px', fontWeight: '600' }],
        'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0.2px', fontWeight: '600' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
        'mono-xs': ['10px', { lineHeight: '12px', letterSpacing: '0px', fontWeight: '600' }],
      },
      colors: {
        // Zinc via CSS vars: no tema Azul vira uma escala azul-marinho
        zinc: {
          50: 'rgb(var(--zl-zinc-50) / <alpha-value>)',
          100: 'rgb(var(--zl-zinc-100) / <alpha-value>)',
          200: 'rgb(var(--zl-zinc-200) / <alpha-value>)',
          300: 'rgb(var(--zl-zinc-300) / <alpha-value>)',
          400: 'rgb(var(--zl-zinc-400) / <alpha-value>)',
          500: 'rgb(var(--zl-zinc-500) / <alpha-value>)',
          600: 'rgb(var(--zl-zinc-600) / <alpha-value>)',
          700: 'rgb(var(--zl-zinc-700) / <alpha-value>)',
          800: 'rgb(var(--zl-zinc-800) / <alpha-value>)',
          900: 'rgb(var(--zl-zinc-900) / <alpha-value>)',
          950: 'rgb(var(--zl-zinc-950) / <alpha-value>)',
        },
        // --- BASE COLORS (ZINC) ---
        background: "hsl(var(--background))",
        'background-secondary': "hsl(var(--background-secondary))",
        foreground: "hsl(var(--foreground))",
        
        // --- CARDS & SURFACES ---
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
          hover: "hsl(var(--card-hover))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        modal: {
          DEFAULT: "hsl(var(--modal))",
          border: "hsl(var(--modal-border))",
        },
        overlay: "hsl(var(--overlay))",
        
        // --- INPUTS & BORDERS ---
        border: "hsl(var(--border))",
        'border-strong': "hsl(var(--border-strong))",
        ring: "hsl(var(--ring))",
        input: "hsl(var(--input))",
        'input-bg': "hsl(var(--input-bg))",
        'input-foreground': "hsl(var(--input-foreground))",
        'input-placeholder': "hsl(var(--input-placeholder))",

        // --- PRIMARY & SECONDARY ---
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          hover: "hsl(var(--primary-hover))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        
        // --- SEMANTIC STATES ---
        destructive: {
          DEFAULT: "hsl(var(--error))",
          foreground: "hsl(var(--error-foreground))",
        },
        success: {
          DEFAULT: "#146C3B",
          foreground: "hsl(var(--success-foreground))",
          bg: "hsl(var(--success-bg))",
        },
        'on-success': '#FFFFFF',
        'success-container': '#D8F3E2',
        'on-success-container': '#0B4625',
        'warning': '#9A5B00',
        'on-warning': '#FFFFFF',
        'warning-container': '#FEF0D6',
        'on-warning-container': '#5C3500',
        'loose': '#0F766E',
        'on-loose': '#FFFFFF',
        'loose-container': '#CCFBF1',
        'on-loose-container': '#115E59',
        // Paleta clara via CSS vars: refino em azul-acinzentado frio
        'light-primary': 'rgb(var(--zl-light-primary) / <alpha-value>)',
        'light-on-primary': 'rgb(var(--zl-light-on-primary) / <alpha-value>)',
        'light-primary-container': 'rgb(var(--zl-light-primary-container) / <alpha-value>)',
        'light-on-primary-container': 'rgb(var(--zl-light-on-primary-container) / <alpha-value>)',
        'light-secondary': 'rgb(var(--zl-light-secondary) / <alpha-value>)',
        'light-on-secondary': 'rgb(var(--zl-light-on-secondary) / <alpha-value>)',
        'light-secondary-container': 'rgb(var(--zl-light-secondary-container) / <alpha-value>)',
        'light-on-secondary-container': 'rgb(var(--zl-light-on-secondary-container) / <alpha-value>)',
        'light-tertiary': 'rgb(var(--zl-light-tertiary) / <alpha-value>)',
        'light-on-tertiary': 'rgb(var(--zl-light-on-tertiary) / <alpha-value>)',
        'light-tertiary-container': 'rgb(var(--zl-light-tertiary-container) / <alpha-value>)',
        'light-on-tertiary-container': 'rgb(var(--zl-light-on-tertiary-container) / <alpha-value>)',
        'light-error': 'rgb(var(--zl-light-error) / <alpha-value>)',
        'light-on-error': 'rgb(var(--zl-light-on-error) / <alpha-value>)',
        'light-error-container': 'rgb(var(--zl-light-error-container) / <alpha-value>)',
        'light-on-error-container': 'rgb(var(--zl-light-on-error-container) / <alpha-value>)',
        'light-background': 'rgb(var(--zl-light-background) / <alpha-value>)',
        'light-on-background': 'rgb(var(--zl-light-on-background) / <alpha-value>)',
        'light-surface': 'rgb(var(--zl-light-surface) / <alpha-value>)',
        'light-surface-dim': 'rgb(var(--zl-light-surface-dim) / <alpha-value>)',
        'light-surface-bright': 'rgb(var(--zl-light-surface-bright) / <alpha-value>)',
        'light-surface-container-lowest': 'rgb(var(--zl-light-surface-container-lowest) / <alpha-value>)',
        'light-surface-container-low': 'rgb(var(--zl-light-surface-container-low) / <alpha-value>)',
        'light-surface-container': 'rgb(var(--zl-light-surface-container) / <alpha-value>)',
        'light-surface-container-high': 'rgb(var(--zl-light-surface-container-high) / <alpha-value>)',
        'light-surface-container-highest': 'rgb(var(--zl-light-surface-container-highest) / <alpha-value>)',
        'light-on-surface': 'rgb(var(--zl-light-on-surface) / <alpha-value>)',
        'light-surface-variant': 'rgb(var(--zl-light-surface-variant) / <alpha-value>)',
        'light-on-surface-variant': 'rgb(var(--zl-light-on-surface-variant) / <alpha-value>)',
        'light-outline': 'rgb(var(--zl-light-outline) / <alpha-value>)',
        'light-outline-variant': 'rgb(var(--zl-light-outline-variant) / <alpha-value>)',
        'light-inverse-surface': 'rgb(var(--zl-light-inverse-surface) / <alpha-value>)',
        'light-inverse-on-surface': 'rgb(var(--zl-light-inverse-on-surface) / <alpha-value>)',
        'light-inverse-primary': 'rgb(var(--zl-light-inverse-primary) / <alpha-value>)',
        // Paleta dark via CSS vars: permite remapear para o tema Azul (marinho)
        'dark-primary': 'rgb(var(--zl-dark-primary) / <alpha-value>)',
        'dark-on-primary': 'rgb(var(--zl-dark-on-primary) / <alpha-value>)',
        'dark-primary-container': 'rgb(var(--zl-dark-primary-container) / <alpha-value>)',
        'dark-on-primary-container': 'rgb(var(--zl-dark-on-primary-container) / <alpha-value>)',
        'dark-secondary': 'rgb(var(--zl-dark-secondary) / <alpha-value>)',
        'dark-on-secondary': 'rgb(var(--zl-dark-on-secondary) / <alpha-value>)',
        'dark-secondary-container': 'rgb(var(--zl-dark-secondary-container) / <alpha-value>)',
        'dark-on-secondary-container': 'rgb(var(--zl-dark-on-secondary-container) / <alpha-value>)',
        'dark-tertiary': 'rgb(var(--zl-dark-tertiary) / <alpha-value>)',
        'dark-on-tertiary': 'rgb(var(--zl-dark-on-tertiary) / <alpha-value>)',
        'dark-tertiary-container': 'rgb(var(--zl-dark-tertiary-container) / <alpha-value>)',
        'dark-on-tertiary-container': 'rgb(var(--zl-dark-on-tertiary-container) / <alpha-value>)',
        'dark-error': 'rgb(var(--zl-dark-error) / <alpha-value>)',
        'dark-on-error': 'rgb(var(--zl-dark-on-error) / <alpha-value>)',
        'dark-error-container': 'rgb(var(--zl-dark-error-container) / <alpha-value>)',
        'dark-on-error-container': 'rgb(var(--zl-dark-on-error-container) / <alpha-value>)',
        'dark-background': 'rgb(var(--zl-dark-background) / <alpha-value>)',
        'dark-on-background': 'rgb(var(--zl-dark-on-background) / <alpha-value>)',
        'dark-surface': 'rgb(var(--zl-dark-surface) / <alpha-value>)',
        'dark-surface-dim': 'rgb(var(--zl-dark-surface-dim) / <alpha-value>)',
        'dark-surface-bright': 'rgb(var(--zl-dark-surface-bright) / <alpha-value>)',
        'dark-surface-container-lowest': 'rgb(var(--zl-dark-surface-container-lowest) / <alpha-value>)',
        'dark-surface-container-low': 'rgb(var(--zl-dark-surface-container-low) / <alpha-value>)',
        'dark-surface-container': 'rgb(var(--zl-dark-surface-container) / <alpha-value>)',
        'dark-surface-container-high': 'rgb(var(--zl-dark-surface-container-high) / <alpha-value>)',
        'dark-surface-container-highest': 'rgb(var(--zl-dark-surface-container-highest) / <alpha-value>)',
        'dark-on-surface': 'rgb(var(--zl-dark-on-surface) / <alpha-value>)',
        'dark-surface-variant': 'rgb(var(--zl-dark-surface-variant) / <alpha-value>)',
        'dark-on-surface-variant': 'rgb(var(--zl-dark-on-surface-variant) / <alpha-value>)',
        'dark-outline': 'rgb(var(--zl-dark-outline) / <alpha-value>)',
        'dark-outline-variant': 'rgb(var(--zl-dark-outline-variant) / <alpha-value>)',
        'dark-inverse-surface': 'rgb(var(--zl-dark-inverse-surface) / <alpha-value>)',
        'dark-inverse-on-surface': 'rgb(var(--zl-dark-inverse-on-surface) / <alpha-value>)',
        'dark-inverse-primary': 'rgb(var(--zl-dark-inverse-primary) / <alpha-value>)',
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          bg: "hsl(var(--warning-bg))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
          bg: "hsl(var(--info-bg))",
        },
        error: {
          DEFAULT: "hsl(var(--error))",
          foreground: "hsl(var(--error-foreground))",
          bg: "hsl(var(--error-bg))",
        },
        
        // Menu Colors System (Preserved)
        "menu-green": {
          DEFAULT: "hsl(var(--menu-green))",
          hover: "hsl(var(--menu-green-hover))",
        },
        "menu-blue": {
          DEFAULT: "hsl(var(--menu-blue))",
          hover: "hsl(var(--menu-blue-hover))",
        },
        "menu-dark-blue": { 
          DEFAULT: "hsl(var(--menu-dark-blue))",
          hover: "hsl(var(--menu-dark-blue-hover))",
        },
        "menu-violet": {
          DEFAULT: "hsl(var(--menu-violet))",
          hover: "hsl(var(--menu-violet-hover))",
        },
        "menu-amber": {
          DEFAULT: "hsl(var(--menu-amber))",
          hover: "hsl(var(--menu-amber-hover))",
        },
        "menu-rose": {
          DEFAULT: "hsl(var(--menu-rose))",
          hover: "hsl(var(--menu-rose-hover))",
        },
        "menu-teal": {
          DEFAULT: "hsl(var(--menu-teal))",
          hover: "hsl(var(--menu-teal-hover))",
        },
      },
      borderRadius: {
        lg: "var(--radius-lg)",
        md: "var(--radius)",
        sm: "var(--radius-sm)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideIn: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(0)" },
        },
        // NOVO: Keyframes para a animação de entrada do conteúdo
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        fadeIn: "fadeIn 0.5s ease-out",
        slideIn: "slideIn 0.3s ease-out",
        // NOVO: Animação de entrada
        'fade-in': 'fade-in 0.5s ease-out forwards',
      },
      boxShadow: {
        'sm': 'var(--shadow-sm)',
        'md': 'var(--shadow-md)',
        'lg': 'var(--shadow-lg)',
        'xl': 'var(--shadow-lg)',
        '2xl': 'var(--shadow-lg)',
      }
    },
  },
  // Adicionando classes dinâmicas ao safelist
  safelist: [
    'bg-primary/20',
    'bg-violet-500/20',
  ],
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
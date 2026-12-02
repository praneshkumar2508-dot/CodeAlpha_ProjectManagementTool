/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        command: {
          bg: '#080B16',
          surface: '#101629',
          card: '#151D33',
          cardHover: '#1B2440',
          border: 'rgba(255, 255, 255, 0.08)',
          borderBright: 'rgba(139, 92, 246, 0.3)',
        },
        navy: {
          DEFAULT: '#0F172A',
          dark: '#080B16',
          light: '#1E293B',
        },
        indigo: {
          brand: '#6366F1',
          hover: '#4F46E5',
          light: 'rgba(99, 102, 241, 0.15)',
        },
        violet: {
          brand: '#8B5CF6',
          hover: '#7C3AED',
          light: 'rgba(139, 92, 246, 0.15)',
        },
        neon: {
          blue: '#38BDF8',
          cyan: '#22D3EE',
          purple: '#A855F7',
          pink: '#F43F5E',
        },
        tech: {
          cyan: '#00F0FF',
          cyanBright: '#67E8F9',
          emerald: '#10E599',
          emeraldBright: '#6EE7B7',
          violet: '#C084FC',
          violetBright: '#E9D5FF',
          indigo: '#818CF8',
          amber: '#FFC000',
          amberBright: '#FDE68A',
          rose: '#FF4D6D',
          roseBright: '#FDA4AF',
        },
        contrast: {
          pure: '#FFFFFF',
          text: '#F8FAFC',
          secondary: '#CBD5E1',
          muted: '#94A3B8',
        },
        surface: {
          DEFAULT: '#151D33',
          muted: '#080B16',
          subtle: '#101629',
          border: 'rgba(255, 255, 255, 0.08)',
        }
      },
      fontFamily: {
        inter: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Inter', 'sans-serif'],
        tech: ['JetBrains Mono', 'Fira Code', 'Menlo', 'monospace'],
        mono: ['JetBrains Mono', 'Fira Code', 'Menlo', 'monospace'],
      },
      boxShadow: {
        subtle: '0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px 0 rgba(0, 0, 0, 0.2)',
        card: '0 8px 32px 0 rgba(0, 0, 0, 0.45)',
        floating: '0 20px 40px -10px rgba(0, 0, 0, 0.6), 0 0 25px rgba(139, 92, 246, 0.15)',
        glow: '0 0 20px rgba(139, 92, 246, 0.35)',
        glowBlue: '0 0 20px rgba(56, 189, 248, 0.35)',
        glowCyan: '0 0 20px rgba(34, 211, 238, 0.35)',
      }
    },
  },
  plugins: [],
}

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ThemeColor } from '@/lib/types'

interface AppState {
  theme: ThemeColor
  setTheme: (theme: ThemeColor) => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'blue',
      setTheme: (theme) => set({ theme }),
      sidebarOpen: false,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
    }),
    { name: 'app-store' }
  )
)

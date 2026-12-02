export {}

declare global {
  interface Window {
    chemStudio?: {
      version: string
      getPlatform: () => string
      onCommand: (callback: (command: string) => void) => () => void
    }
  }
}

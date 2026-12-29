export function useTheme() {
  const colorMode = useColorMode()
  const themeIcon = computed(() => colorMode.value === "dark" ? "tabler:sun" : "tabler:moon")

  const toggleTheme = () => colorMode.preference = colorMode.value === "light" ? "dark" : "light"

  return { colorMode, themeIcon, toggleTheme }
}

<template>
  <header class="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
    <nav class="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
      <div class="navigation-group gap-4">
        <nuxt-link to="/" class="flex items-center" aria-label="TuneLens home">
          <img src="/favicon.svg" alt="TuneLens" class="size-7">
        </nuxt-link>
      </div>

      <div class="navigation-group">
        <template v-if="loggedIn">
          <span class="hidden text-sm text-muted-foreground md:inline">
            {{ user?.name }}
          </span>
          <button type="button" class="btn" @click="signOut">
            Logout
          </button>
        </template>
        <button v-else type="button" class="btn-primary" @click="signIn('spotify')">
          Sign In
        </button>

        <nuxt-link to="https://github.com/matimortari/tunelens" class="btn-ghost" aria-label="GitHub">
          <icon name="simple-icons:github" size="20" />
        </nuxt-link>

        <button type="button" class="btn-ghost" aria-label="Toggle theme" @click="toggleTheme">
          <icon :name="themeIcon" size="20" />
        </button>
      </div>
    </nav>
  </header>
</template>

<script setup lang="ts">
const { toggleTheme, themeIcon } = useTheme()
const { loggedIn, user } = useUserSession()
const { signIn, signOut } = useSession()
</script>

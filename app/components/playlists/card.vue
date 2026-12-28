<template>
  <article class="card flex flex-col gap-2">
    <img v-if="playlist.image" :src="playlist.image" :alt="`Cover art for ${playlist.name}`" class="h-40 w-full rounded-lg object-cover">
    <div v-else class="flex h-40 w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
      <icon name="ph:music-notes-bold" size="30" />
    </div>

    <div class="flex flex-col gap-1">
      <h4 class="truncate">
        {{ playlist.name }}
      </h4>
      <p class="text-caption line-clamp-2">
        {{ playlist.description || "No description provided." }}
      </p>
      <p class="text-caption text-xs!">
        {{ playlist.tracksTotal }} tracks · by {{ playlist.ownerName }}
      </p>
    </div>

    <div class="navigation-group mt-auto">
      <button type="button" class="btn flex-1" @click="emit('open', playlist)">
        <icon name="ph:list-bullets-bold" size="20" />
        <span>View Tracklist</span>
      </button>
      <nuxt-link
        v-if="playlist.externalUrl" :to="playlist.externalUrl"
        target="_blank" class="btn"
        aria-label="Open in Spotify"
      >
        <icon name="simple-icons:spotify" size="20" />
      </nuxt-link>
    </div>
  </article>
</template>

<script setup lang="ts">
defineProps<{ playlist: Playlist }>()

const emit = defineEmits<{ open: [playlist: Playlist] }>()
</script>

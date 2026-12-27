import { useState } from 'react';
import useSWR, { mutate } from 'swr';
import {
  CreateRecipeInput,
  EditCookInput,
  EditRecipeInput,
  LogCookInput,
  blocksApi,
  commentsApi,
  cookCommentsApi,
  cooksApi,
  friendsApi,
  notificationsApi,
  recipesApi,
  restaurantsApi,
  discoverApi,
  visitsApi,
  AddRestaurantInput,
  LogVisitInput,
  EditGroupInput,
  groupsApi,
  ApiError,
  dishesApi,
  RadiusMi,
} from './api';
import { useAuth } from './auth-context';
import type { DiscoverScope } from '@/types';

const FRIENDS_KEY = 'friends';
const FEED_KEY = 'friends:feed';
const NOTIFICATIONS_KEY = 'notifications';
const BLOCKS_KEY = 'blocks';

const RECIPES_KEY = 'recipes';
const recipeKey = (id: string) => ['recipe', id] as const;
const commentsKey = (id: string) => ['recipe-comments', id] as const;
const cookCommentsKey = (id: string) => ['cook-comments', id] as const;
const COOKS_MINE_KEY = 'cooks:mine';
const cooksForRecipeKey = (id: string) => ['cooks:recipe', id] as const;
const cookKey = (id: string) => ['cook', id] as const;

export function useRecipes() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading } = useSWR(
    isAuthenticated ? RECIPES_KEY : null,
    () => recipesApi.list(),
  );

  return {
    recipes: data ?? [],
    isLoading: isAuthenticated ? isLoading : false,
    error,
    createRecipe: async (body: CreateRecipeInput) => {
      const created = await recipesApi.create(body);
      mutate(RECIPES_KEY);
      return created;
    },
    editRecipe: async (id: string, fields: EditRecipeInput) => {
      const updated = await recipesApi.edit(id, fields);
      mutate(RECIPES_KEY);
      mutate(recipeKey(id));
      return updated;
    },
    deleteRecipe: async (id: string) => {
      await recipesApi.delete(id);
      mutate(RECIPES_KEY);
    },
  };
}

/** Friends feed — mixed recipes + cooks from caller + accepted friends. */
export function useFeed() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading, mutate: mutateFeed } = useSWR(
    isAuthenticated ? FEED_KEY : null,
    () => friendsApi.feed(),
  );
  return {
    items: data?.items ?? [],
    friendCount: data?.friendCount ?? 0,
    isLoading: isAuthenticated ? isLoading : false,
    error,
    refresh: () => mutateFeed(),
  };
}

/** Blocked users list + mutators. */
export function useBlocks() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading, mutate: mutateBlocks } = useSWR(
    isAuthenticated ? BLOCKS_KEY : null,
    () => blocksApi.list(),
  );
  void mutateBlocks;
  return {
    blocked: data?.blocked ?? [],
    isLoading: isAuthenticated ? isLoading : false,
    error,
    block: async (blockedUserId: string) => {
      await blocksApi.add(blockedUserId);
      mutate(BLOCKS_KEY);
      mutate(FRIENDS_KEY); // server side wipes friendship; refetch
      mutate(FEED_KEY);
    },
    unblock: async (blockedUserId: string) => {
      await blocksApi.remove(blockedUserId);
      mutate(BLOCKS_KEY);
      mutate(FEED_KEY);
    },
  };
}

/** Notifications inbox + unread count + mutators. */
export function useNotifications() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading, mutate: mutateNotifs } = useSWR(
    isAuthenticated ? NOTIFICATIONS_KEY : null,
    () => notificationsApi.list({ limit: 50 }),
    {
      // Poll every 30s so the bell badge stays fresh without a websocket.
      refreshInterval: 30_000,
      revalidateOnFocus: true,
    },
  );
  const items = data?.items ?? [];
  const unreadCount = items.filter((n) => !n.read).length;

  return {
    items,
    unreadCount,
    isLoading: isAuthenticated ? isLoading : false,
    error,
    refresh: () => mutateNotifs(),
    markRead: async (sortKey: string) => {
      // Optimistic flip
      mutateNotifs(
        (prev) => prev && {
          ...prev,
          items: prev.items.map((n) => (n.sortKey === sortKey ? { ...n, read: true } : n)),
        },
        { revalidate: false },
      );
      try {
        await notificationsApi.markRead(sortKey);
      } finally {
        mutateNotifs();
      }
    },
    markAllRead: async () => {
      mutateNotifs(
        (prev) => prev && {
          ...prev,
          items: prev.items.map((n) => ({ ...n, read: true })),
        },
        { revalidate: false },
      );
      try {
        await notificationsApi.markAllRead();
      } finally {
        mutateNotifs();
      }
    },
  };
}

/** All friendship state in one shot, plus mutator helpers. */
export function useFriends() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading, mutate: mutateFriends } = useSWR(
    isAuthenticated ? FRIENDS_KEY : null,
    () => friendsApi.list(),
  );
  return {
    friends: data?.friends ?? [],
    incomingPending: data?.incomingPending ?? [],
    outgoingPending: data?.outgoingPending ?? [],
    isLoading: isAuthenticated ? isLoading : false,
    error,
    refresh: () => mutateFriends(),
    addFriend: async (friendUserId: string) => {
      const res = await friendsApi.add(friendUserId);
      mutate(FRIENDS_KEY);
      mutate(FEED_KEY);
      return res;
    },
    respond: async (friendUserId: string, action: 'accept' | 'decline') => {
      const res = await friendsApi.respond(friendUserId, action);
      mutate(FRIENDS_KEY);
      mutate(FEED_KEY);
      return res;
    },
    remove: async (friendUserId: string) => {
      await friendsApi.remove(friendUserId);
      mutate(FRIENDS_KEY);
      mutate(FEED_KEY);
    },
  };
}

/**
 * Public recipes feed with cursor pagination.
 *
 * SWR fetches the first page; subsequent pages live in local state and
 * append on `loadMore()`. Refetch on focus is disabled to avoid
 * obliterating the appended state.
 */
export function usePublicRecipes() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading } = useSWR(
    isAuthenticated ? 'recipes:public' : null,
    () => recipesApi.listPublic({ limit: 50 }),
    { revalidateOnFocus: false },
  );

  const [extraPages, setExtraPages] = useState<{
    items: Awaited<ReturnType<typeof recipesApi.listPublic>>['items'];
    nextCursor: string | null;
  }[]>([]);

  const recipes = [
    ...(data?.items ?? []),
    ...extraPages.flatMap((p) => p.items),
  ];
  const nextCursor =
    extraPages.length > 0
      ? extraPages[extraPages.length - 1].nextCursor
      : data?.nextCursor ?? null;

  return {
    recipes,
    nextCursor,
    isLoading: isAuthenticated ? isLoading : false,
    error,
    loadMore: async () => {
      if (!nextCursor) return;
      const next = await recipesApi.listPublic({ limit: 50, cursor: nextCursor });
      setExtraPages((prev) => [...prev, { items: next.items, nextCursor: next.nextCursor }]);
    },
  };
}

/** Recipes by another user (filtered to public on the server). */
export function useUserRecipes(authorUserId: string | null) {
  const { isAuthenticated } = useAuth();
  const key = authorUserId && isAuthenticated ? ['user-recipes', authorUserId] as const : null;
  const { data, error, isLoading } = useSWR(key, () =>
    authorUserId ? recipesApi.list(authorUserId) : Promise.reject(new Error('no id')),
  );
  return { recipes: data ?? [], isLoading, error };
}

export function useRecipe(recipeId: string | null) {
  const { isAuthenticated } = useAuth();
  const key = recipeId && isAuthenticated ? recipeKey(recipeId) : null;
  const { data, error, isLoading, mutate: mutateOne } = useSWR(key, () =>
    recipeId ? recipesApi.get(recipeId) : Promise.reject(new Error('no id')),
  );

  return {
    recipe: data,
    isLoading,
    error,
    refresh: () => mutateOne(),
    rate: async (axes: import('./api').RateAxes) => {
      if (!recipeId) return;
      await recipesApi.rate(recipeId, axes);
      mutateOne();
      mutate(RECIPES_KEY);
    },
    edit: async (fields: EditRecipeInput) => {
      if (!recipeId) return;
      const updated = await recipesApi.edit(recipeId, fields);
      mutateOne(updated, { revalidate: false });
      mutate(RECIPES_KEY);
      return updated;
    },
    remove: async () => {
      if (!recipeId) return;
      await recipesApi.delete(recipeId);
      mutate(RECIPES_KEY);
    },
  };
}

export function useRecipeComments(recipeId: string | null) {
  const { isAuthenticated } = useAuth();
  const key = recipeId && isAuthenticated ? commentsKey(recipeId) : null;
  const { data, error, isLoading } = useSWR(key, () =>
    recipeId ? commentsApi.list(recipeId) : Promise.resolve([]),
  );

  return {
    comments: data ?? [],
    isLoading,
    error,
    addComment: async (text: string) => {
      if (!recipeId) return;
      await commentsApi.add(recipeId, text);
      mutate(commentsKey(recipeId));
    },
    deleteComment: async (commentId: string) => {
      if (!recipeId) return;
      await commentsApi.delete(recipeId, commentId);
      mutate(commentsKey(recipeId));
    },
  };
}

export function useCookComments(cookId: string | null) {
  const { isAuthenticated } = useAuth();
  const key = cookId && isAuthenticated ? cookCommentsKey(cookId) : null;
  const { data, error, isLoading } = useSWR<Awaited<ReturnType<typeof cookCommentsApi.list>>>(
    key,
    () => (cookId ? cookCommentsApi.list(cookId) : Promise.resolve([])),
  );
  return {
    comments: data ?? [],
    isLoading,
    error,
    addComment: async (text: string) => {
      if (!cookId) return;
      await cookCommentsApi.add(cookId, text);
      mutate(cookCommentsKey(cookId));
    },
    deleteComment: async (commentId: string) => {
      if (!cookId) return;
      await cookCommentsApi.delete(cookId, commentId);
      mutate(cookCommentsKey(cookId));
    },
  };
}

export function useMyCooks() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading } = useSWR(
    isAuthenticated ? COOKS_MINE_KEY : null,
    () => cooksApi.list('mine'),
  );

  return {
    cooks: data ?? [],
    isLoading: isAuthenticated ? isLoading : false,
    error,
  };
}

export function useRecipeCooks(recipeId: string | null) {
  const { isAuthenticated } = useAuth();
  const key = recipeId && isAuthenticated ? cooksForRecipeKey(recipeId) : null;
  const { data, error, isLoading } = useSWR(key, () =>
    recipeId ? cooksApi.list('recipe', recipeId) : Promise.resolve([]),
  );

  return {
    cooks: data ?? [],
    isLoading,
    error,
  };
}

export function useCook(cookId: string | null) {
  const { isAuthenticated } = useAuth();
  const key = cookId && isAuthenticated ? cookKey(cookId) : null;
  const { data, error, isLoading, mutate: mutateOne } = useSWR(key, () =>
    cookId ? cooksApi.get(cookId) : Promise.reject(new Error('no id')),
  );

  return {
    cook: data,
    isLoading,
    error,
    edit: async (fields: EditCookInput) => {
      if (!cookId) return;
      const updated = await cooksApi.edit(cookId, fields);
      mutateOne(updated, { revalidate: false });
      mutate(COOKS_MINE_KEY);
      return updated;
    },
    remove: async () => {
      if (!cookId) return;
      await cooksApi.delete(cookId);
      mutate(COOKS_MINE_KEY);
    },
  };
}

export async function logCook(body: LogCookInput) {
  const cook = await cooksApi.log(body);
  mutate(COOKS_MINE_KEY);
  mutate(cooksForRecipeKey(body.recipeId));
  mutate(recipeKey(body.recipeId));
  mutate(RECIPES_KEY);
  return cook;
}

const MY_PLACES_KEY = 'places:mine';
const placeKey = (id: string) => ['place', id] as const;

export function useNearby(point: { lat: number; lng: number } | null, q: string, radiusMi: RadiusMi) {
  const { isAuthenticated } = useAuth();
  const key =
    isAuthenticated && point
      ? (['places:nearby', point.lat.toFixed(4), point.lng.toFixed(4), q, radiusMi] as const)
      : null;
  const { data, error, isLoading, mutate: retry } = useSWR(
    key,
    () => restaurantsApi.nearby(point!.lat, point!.lng, radiusMi, q || undefined),
    { keepPreviousData: true },
  );
  return {
    restaurants: data?.restaurants ?? [],
    center: data?.center ?? null,
    searchedMi: data?.radiusMi ?? radiusMi,
    isLoading: !!key && isLoading,
    error,
    retry: () => retry(),
  };
}

export function useMyPlaces() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading, mutate: retry } = useSWR(isAuthenticated ? MY_PLACES_KEY : null, () =>
    restaurantsApi.mine(),
  );
  return { places: data?.restaurants ?? [], isLoading: isAuthenticated ? isLoading : false, error, retry: () => retry() };
}

export function usePlace(restaurantId: string | null) {
  const { isAuthenticated } = useAuth();
  const key = restaurantId && isAuthenticated ? placeKey(restaurantId) : null;
  const { data, error, isLoading, mutate: retry } = useSWR(key, () => restaurantsApi.get(restaurantId!), {
    // A requested menu search runs in the background; poll until it settles.
    refreshInterval: (d) => (d?.restaurant.menu?.status === 'finding' ? 4000 : 0),
  });
  return { place: data, isLoading, error, retry: () => retry() };
}

/** Starts the web search for a place's menu; usePlace polls until it settles. */
export async function findMenu(restaurantId: string) {
  const place = await restaurantsApi.get(restaurantId, true);
  await mutate(placeKey(restaurantId), place, { revalidate: false });
}

export async function addRestaurant(body: AddRestaurantInput) {
  const { restaurant } = await restaurantsApi.add(body);
  mutate((key) => Array.isArray(key) && key[0] === 'places:nearby');
  return restaurant;
}

export async function logVisit(body: LogVisitInput) {
  const { visit } = await visitsApi.log(body);
  mutate(placeKey(body.restaurantId));
  mutate(MY_PLACES_KEY);
  mutate((key) => Array.isArray(key) && key[0] === 'places:nearby');
  return visit;
}

/** dishes/add takes at most 50 names per call; a menu import can have up to 200. */
export async function addDishes(restaurantId: string, names: string[]) {
  for (let i = 0; i < names.length; i += 50) {
    await dishesApi.add(restaurantId, names.slice(i, i + 50));
  }
  mutate(placeKey(restaurantId));
}

export function useDiscover(point: { lat: number; lng: number } | null, scope: DiscoverScope) {
  const { isAuthenticated } = useAuth();
  const key =
    isAuthenticated && point ? (['discover', point.lat.toFixed(4), point.lng.toFixed(4), scope] as const) : null;
  const { data, error, isLoading, mutate: retry } = useSWR(key, () =>
    discoverApi.nearby(point!.lat, point!.lng, scope),
  );
  return {
    restaurants: data?.restaurants ?? [],
    recentVisits: data?.recentVisits ?? [],
    isLoading: !!key && isLoading,
    error,
    retry: () => retry(),
  };
}

const GROUPS_KEY = 'groups';
const isGroupKey = (groupId: string) => (key: unknown) => Array.isArray(key) && key[0] === 'group' && key[1] === groupId;

export function useGroups() {
  const { isAuthenticated } = useAuth();
  const { data, error, isLoading, mutate: retry } = useSWR(isAuthenticated ? GROUPS_KEY : null, () => groupsApi.list());
  return { groups: data?.groups ?? [], isLoading: isAuthenticated ? isLoading : false, error, retry: () => retry() };
}

export function useGroup(groupId: string | null, point: { lat: number; lng: number } | null) {
  const { isAuthenticated } = useAuth();
  const key =
    groupId && isAuthenticated
      ? (['group', groupId, point ? `${point.lat.toFixed(4)},${point.lng.toFixed(4)}` : 'all'] as const)
      : null;
  const { data, error, isLoading, mutate: retry } = useSWR(key, () => groupsApi.get(groupId!, point ?? undefined), {
    keepPreviousData: true,
  });
  // keepPreviousData is for the near-me toggle; never show one group's board under another's id.
  const board = data?.group.groupId === groupId ? data : undefined;
  return { board, isLoading: !!key && isLoading, error, retry: () => retry() };
}

export async function createGroup(name: string, memberIds: string[]) {
  const { group } = await groupsApi.create(name, memberIds);
  mutate(GROUPS_KEY);
  return group;
}

/** groups/edit and groups/leave answer 409 when a concurrent write bumped the group's version; one retry clears it. */
async function retryOnConflict<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 409) throw err;
    return call();
  }
}

export async function editGroup(body: EditGroupInput) {
  const { group } = await retryOnConflict(() => groupsApi.edit(body));
  mutate(GROUPS_KEY);
  mutate(isGroupKey(body.groupId));
  return group;
}

export async function leaveGroup(groupId: string) {
  await retryOnConflict(() => groupsApi.leave(groupId));
  mutate(GROUPS_KEY);
}

export async function deleteGroup(groupId: string) {
  await groupsApi.delete(groupId);
  mutate(GROUPS_KEY);
}

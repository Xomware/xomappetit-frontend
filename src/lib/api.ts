import {
  AxisScores,
  Cook,
  DiscoverResult,
  DiscoverScope,
  Dish,
  Group,
  GroupBoard,
  GroupSummary,
  MyPlace,
  NearbyRestaurant,
  PlaceDetail,
  Privacy,
  Recipe,
  RecipeComment,
  Restaurant,
  Visit,
} from '@/types';
import { getJwtToken } from './auth-context';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.xomappetit.xomware.com';

export class AuthRequiredError extends Error {
  constructor(message = 'Authentication required') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`API error ${status}: ${detail}`);
    this.name = 'ApiError';
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getJwtToken();
  if (!token) throw new AuthRequiredError();
  return { Authorization: `Bearer ${token}` };
}

function handleUnauthorized() {
  if (typeof window === 'undefined') return;
  setTimeout(() => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/auth/sign-in?next=${next}`);
  }, 0);
}

async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const auth = await authHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...auth,
    },
    body: body == null ? undefined : JSON.stringify(body),
  });
  if (res.status === 401) {
    handleUnauthorized();
    throw new AuthRequiredError();
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    // Dining routes answer { error }; older routes may send plain text.
    let message = text;
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && 'error' in parsed && typeof parsed.error === 'string') {
        message = parsed.error;
      }
    } catch {}
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface CreateRecipeInput {
  name: string;
  description?: string;
  timeMinutes?: number;
  servings?: number;
  difficulty?: Recipe['difficulty'];
  proteinSource?: string;
  proteinTypes?: Recipe['proteinTypes'];
  tags?: Recipe['tags'];
  ingredients?: Recipe['ingredients'];
  instructions?: Recipe['instructions'];
  macros?: Recipe['macros'];
  macrosScope?: Recipe['macrosScope'];
  privacy?: Recipe['privacy'];
}

export type EditRecipeInput = Partial<CreateRecipeInput>;

export interface RateRecipeResult {
  recipeId: string;
  userId: string;
  rating: number | null;
  spiciness: number | null;
  sweetness: number | null;
  saltiness: number | null;
  richness: number | null;
  avgRating: number | null;
  ratingCount: number;
  spicinessAvg: number | null;
  spicinessCount: number;
  sweetnessAvg: number | null;
  sweetnessCount: number;
  saltinessAvg: number | null;
  saltinessCount: number;
  richnessAvg: number | null;
  richnessCount: number;
}

export interface RateAxes {
  rating?: number;
  spiciness?: number;
  sweetness?: number;
  saltiness?: number;
  richness?: number;
}

export interface ListPublicFilters {
  tags?: Recipe['tags'];
  proteinTypes?: Recipe['proteinTypes'];
  maxTimeMinutes?: number;
}

export type RecipeDraft = CreateRecipeInput;

export interface ImportRecipeResult {
  draft: RecipeDraft;
  source: 'json-ld' | 'claude';
}

export interface ComputeMacrosResult {
  macros: Recipe['macros'];
  macrosScope: Recipe['macrosScope'];
  servings: number;
  coverage: {
    matched: number;
    total: number;
    unmatched: string[];
  };
}

export interface RecipesPublicPage {
  items: Recipe[];
  nextCursor: string | null;
}

export interface FriendsListResponse {
  friends: { userId: string; since: string }[];
  incomingPending: { userId: string; requestedAt: string }[];
  outgoingPending: { userId: string; requestedAt: string }[];
}

export type FeedItem =
  | { type: 'recipe'; recipe: Recipe }
  | { type: 'cook'; cook: Cook; recipe: Recipe };

export interface FriendsFeedResponse {
  items: FeedItem[];
  friendCount: number;
}

export const friendsApi = {
  list: (): Promise<FriendsListResponse> =>
    apiPost<FriendsListResponse>('/friends/list'),
  add: (friendUserId: string): Promise<{ status: 'pending' | 'accepted'; alreadyFriends?: boolean; alreadyRequested?: boolean; mutualRequest?: boolean }> =>
    apiPost('/friends/add', { friendUserId }),
  respond: (friendUserId: string, action: 'accept' | 'decline'): Promise<{ status: 'accepted' | 'declined' }> =>
    apiPost('/friends/respond', { friendUserId, action }),
  remove: (friendUserId: string): Promise<{ status: 'removed' }> =>
    apiPost('/friends/remove', { friendUserId }),
  feed: (limit = 50): Promise<FriendsFeedResponse> =>
    apiPost<FriendsFeedResponse>('/friends/feed', { limit }),
};

export const recipesApi = {
  /** Caller's own recipes (default), or another user's public recipes when `authorUserId` is set. */
  list: (authorUserId?: string): Promise<Recipe[]> =>
    apiPost<Recipe[]>('/recipes/list', authorUserId ? { authorUserId } : undefined),
  /** Global feed of `privacy = 'public'` recipes, newest first. */
  listPublic: (opts?: { limit?: number; cursor?: string } & ListPublicFilters): Promise<RecipesPublicPage> =>
    apiPost<RecipesPublicPage>('/recipes/list-public', opts ?? {}),
  create: (body: CreateRecipeInput): Promise<Recipe> =>
    apiPost<Recipe>('/recipes/create', body),
  get: (recipeId: string): Promise<Recipe> =>
    apiPost<Recipe>('/recipes/get', { recipeId }),
  edit: (recipeId: string, fields: EditRecipeInput): Promise<Recipe> =>
    apiPost<Recipe>('/recipes/edit', { recipeId, ...fields }),
  delete: (recipeId: string): Promise<void> =>
    apiPost<void>('/recipes/delete', { recipeId }),
  rate: (recipeId: string, axes: RateAxes): Promise<RateRecipeResult> =>
    apiPost<RateRecipeResult>('/recipes/rate', { recipeId, ...axes }),
  like: (recipeId: string): Promise<{ recipeId: string; likeCount: number; likedByMe: boolean }> =>
    apiPost('/recipes/like', { recipeId }),
  importUrl: (url: string): Promise<ImportRecipeResult> =>
    apiPost<ImportRecipeResult>('/recipes/import-url', { url }),
  importText: (text: string): Promise<ImportRecipeResult> =>
    apiPost<ImportRecipeResult>('/recipes/import-text', { text }),
  computeMacros: (
    ingredients: Recipe['ingredients'],
    opts?: { servings?: number; macrosScope?: Recipe['macrosScope'] },
  ): Promise<ComputeMacrosResult> =>
    apiPost<ComputeMacrosResult>('/recipes/compute-macros', {
      ingredients,
      servings: opts?.servings,
      macrosScope: opts?.macrosScope,
    }),
};

export const commentsApi = {
  list: (recipeId: string): Promise<RecipeComment[]> =>
    apiPost<RecipeComment[]>('/recipes/comments-list', { recipeId }),
  add: (recipeId: string, text: string): Promise<RecipeComment> =>
    apiPost<RecipeComment>('/recipes/comment-add', { recipeId, text }),
  delete: (recipeId: string, commentId: string): Promise<void> =>
    apiPost<void>('/recipes/comment-delete', { recipeId, commentId }),
};

export interface LogCookInput {
  recipeId: string;
  cookedAt?: string;
  chefs?: string[];
  diners?: string[];
  notes?: string;
  photoUrl?: string | null;
  rating?: number | null;
  spiciness?: number | null;
  sweetness?: number | null;
  saltiness?: number | null;
  richness?: number | null;
}

export interface EditCookInput {
  notes?: string;
  photoUrl?: string | null;
  rating?: number | null;
  spiciness?: number | null;
  sweetness?: number | null;
  saltiness?: number | null;
  richness?: number | null;
}

export type CookListScope = 'mine' | 'recipe';

export const cooksApi = {
  log: (body: LogCookInput): Promise<Cook> => apiPost<Cook>('/cooks/log', body),
  list: (scope: CookListScope, recipeId?: string): Promise<Cook[]> =>
    apiPost<Cook[]>('/cooks/list', { scope, ...(recipeId ? { recipeId } : {}) }),
  get: (cookId: string): Promise<Cook> => apiPost<Cook>('/cooks/get', { cookId }),
  edit: (cookId: string, fields: EditCookInput): Promise<Cook> =>
    apiPost<Cook>('/cooks/edit', { cookId, ...fields }),
  delete: (cookId: string): Promise<void> =>
    apiPost<void>('/cooks/delete', { cookId }),
};

export interface CookComment {
  cookId: string;
  commentId: string;
  userId: string;
  text: string;
  createdAt: string;
}

export const cookCommentsApi = {
  list: (cookId: string): Promise<CookComment[]> =>
    apiPost<CookComment[]>('/cooks/comments-list', { cookId }),
  add: (cookId: string, text: string): Promise<CookComment> =>
    apiPost<CookComment>('/cooks/comment-add', { cookId, text }),
  delete: (cookId: string, commentId: string): Promise<void> =>
    apiPost<void>('/cooks/comment-delete', { cookId, commentId }),
};

export type NotificationType =
  | 'friend_request'
  | 'friend_accept'
  | 'recipe_liked'
  | 'comment_added';

export interface Notification {
  userId: string;
  sortKey: string;
  notifId: string;
  type: NotificationType;
  actorUserId: string;
  refType: 'recipe' | 'cook' | 'friend';
  refId: string;
  meta: { recipeName?: string } | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationsListResponse {
  items: Notification[];
  nextCursor: string | null;
  unreadInPage: number;
}

export const notificationsApi = {
  list: (opts?: { limit?: number; cursor?: string }): Promise<NotificationsListResponse> =>
    apiPost<NotificationsListResponse>('/notifications/list', opts ?? {}),
  markRead: (sortKey: string): Promise<{ updated: number }> =>
    apiPost('/notifications/mark-read', { sortKey }),
  markAllRead: (): Promise<{ updated: number }> =>
    apiPost('/notifications/mark-read', { all: true }),
};

export interface BlockedUser {
  userId: string;
  blockedAt: string;
}

export const blocksApi = {
  list: (): Promise<{ blocked: BlockedUser[] }> => apiPost('/blocks/list'),
  add: (blockedUserId: string): Promise<{ status: 'blocked' }> =>
    apiPost('/blocks/add', { blockedUserId }),
  remove: (blockedUserId: string): Promise<{ status: 'unblocked' }> =>
    apiPost('/blocks/remove', { blockedUserId }),
};

export type ReportRefType = 'user' | 'recipe' | 'cook' | 'comment';

export const reportsApi = {
  add: (refType: ReportRefType, refId: string, reason?: string): Promise<{ status: 'received' }> =>
    apiPost('/reports/add', { refType, refId, reason: reason || '' }),
};

export const searchApi = {
  recipes: (q: string, limit = 30): Promise<{ items: Recipe[] }> =>
    apiPost<{ items: Recipe[] }>('/recipes/search', { q, limit }),
};

const USERS_API_BASE_URL =
  process.env.NEXT_PUBLIC_USERS_API_URL || 'https://api.xomware.com';

/** Cross-domain user search via xomware /users/search. Direct fetch
 * because USERS_API_BASE differs from xomappetit's API_BASE. */
export const usersSearchApi = {
  byHandlePrefix: async (
    q: string,
    limit = 20,
  ): Promise<{ users: import('./users').PublicUserProfile[] }> => {
    const auth = await authHeaders();
    const res = await fetch(`${USERS_API_BASE_URL}/users/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ q, limit }),
    });
    if (res.status === 401) {
      handleUnauthorized();
      throw new AuthRequiredError();
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Users search ${res.status}: ${text}`);
    }
    return res.json();
  },
};

export interface AddRestaurantInput {
  name: string;
  lat: number;
  lng: number;
  address?: string;
  category?: string;
}

export const RADII_MI = [3, 10, 25] as const;
export type RadiusMi = (typeof RADII_MI)[number];

/** `center` is set when `q` ended in a city and the search ran there instead. */
export interface NearbyResult {
  restaurants: NearbyRestaurant[];
  radiusMi?: number;
  center?: { lat: number; lng: number; label: string } | null;
}

export const restaurantsApi = {
  nearby: (lat: number, lng: number, radiusMi: RadiusMi, q?: string): Promise<NearbyResult> =>
    apiPost('/restaurants/nearby', { lat, lng, radiusMi, ...(q ? { q } : {}) }),
  get: (restaurantId: string, findMenu = false): Promise<PlaceDetail> =>
    apiPost('/restaurants/get', { restaurantId, ...(findMenu ? { findMenu } : {}) }),
  add: (body: AddRestaurantInput): Promise<{ restaurant: Restaurant }> => apiPost('/restaurants/add', body),
  mine: (): Promise<{ restaurants: MyPlace[] }> => apiPost('/restaurants/mine', {}),
};

/** A dish row is either an existing dish (`dishId`) or a new one created by `name`. */
export interface LogDishRating {
  dishId?: string;
  name?: string;
  score: number;
  notes?: string;
}

export interface LogVisitInput {
  restaurantId: string;
  visitedAt?: string;
  ratings: AxisScores;
  notes?: string;
  privacy: Privacy;
  dishRatings: LogDishRating[];
}

export const visitsApi = {
  log: (body: LogVisitInput): Promise<{ visit: Visit }> => apiPost('/visits/log', body),
};

export interface MenuDraftDish {
  name: string;
  description?: string;
  price?: number;
  exists: boolean;
}

export type MenuSource = { image: { mediaType: 'image/jpeg'; data: string } } | { url: string };

export const dishesApi = {
  import: (restaurantId: string, source: MenuSource): Promise<{ dishes: MenuDraftDish[]; source: 'jsonld' | 'llm' }> =>
    apiPost('/dishes/import', { restaurantId, ...source }),
  add: (restaurantId: string, names: string[]): Promise<{ dishes: Dish[] }> =>
    apiPost('/dishes/add', { restaurantId, names }),
};

export const discoverApi = {
  nearby: (lat: number, lng: number, scope: DiscoverScope): Promise<DiscoverResult> =>
    apiPost('/discover/nearby', { lat, lng, scope }),
};

export interface EditGroupInput {
  groupId: string;
  name?: string;
  addIds?: string[];
  removeIds?: string[];
}

export const groupsApi = {
  list: (): Promise<{ groups: GroupSummary[] }> => apiPost('/groups/list', {}),
  get: (groupId: string, point?: { lat: number; lng: number }): Promise<GroupBoard> =>
    apiPost('/groups/get', { groupId, ...(point ? { lat: point.lat, lng: point.lng } : {}) }),
  create: (name: string, memberIds: string[]): Promise<{ group: Group }> =>
    apiPost('/groups/create', { name, memberIds }),
  edit: (body: EditGroupInput): Promise<{ group: Group }> => apiPost('/groups/edit', body),
  leave: (groupId: string): Promise<{ ok: true }> => apiPost('/groups/leave', { groupId }),
  delete: (groupId: string): Promise<{ ok: true }> => apiPost('/groups/delete', { groupId }),
};

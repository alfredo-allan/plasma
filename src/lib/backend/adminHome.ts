import { apiFetch, apiUpload } from "../apiClient";

/**
 * Painel > aba Home - categorias (card da home) e carrossel. Rotas em
 * `plasma-api/app/admin/__init__.py`. Depois de salvar, o painel chama
 * `refreshStorefront()` pra home atualizar na hora.
 */

export interface HomeCategoryAdmin {
  id: string;
  label: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  showOnHome: boolean;
  /** Selo "Em breve" do card na home (pré-lançamento). null = sem selo */
  badgeLabel: string | null;
}

export type SlideTheme = "Orange" | "Blue" | "Navy" | "Lime" | "Pink";

export interface HomeSlideAdmin {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string;
  linkUrl: string | null;
  buttonLabel: string | null;
  theme: SlideTheme;
  sortOrder: number;
  isActive: boolean;
  /** Selo "Em breve" no slide. null = sem selo */
  badgeLabel: string | null;
}

export type SlideInput = Omit<HomeSlideAdmin, "id" | "sortOrder"> & { sortOrder?: number };

// ---- categorias -----------------------------------------------------------

export async function listHomeCategories(): Promise<HomeCategoryAdmin[]> {
  const { items } = await apiFetch<{ items: HomeCategoryAdmin[] }>("/categories");
  return items;
}

export async function createCategory(token: string, input: Partial<HomeCategoryAdmin> & { id: string; label: string }) {
  const { category } = await apiFetch<{ category: HomeCategoryAdmin }>("/admin/categories", { method: "POST", token, body: input });
  return category;
}

export async function updateCategory(token: string, id: string, patch: Partial<Omit<HomeCategoryAdmin, "id">>) {
  const { category } = await apiFetch<{ category: HomeCategoryAdmin }>(`/admin/categories/${encodeURIComponent(id)}`, {
    method: "PATCH",
    token,
    body: patch,
  });
  return category;
}

export async function deleteCategory(token: string, id: string): Promise<void> {
  await apiFetch(`/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE", token });
}

export async function uploadCategoryImage(token: string, id: string, file: File, onProgress?: (fraction: number) => void) {
  const form = new FormData();
  form.append("file", file);
  const { category } = await apiUpload<{ category: HomeCategoryAdmin }>(`/admin/categories/${encodeURIComponent(id)}/image`, form, {
    token,
    onProgress,
  });
  return category;
}

// ---- carrossel ------------------------------------------------------------

export async function listSlides(token: string): Promise<HomeSlideAdmin[]> {
  const { items } = await apiFetch<{ items: HomeSlideAdmin[] }>("/admin/home/slides", { token });
  return items;
}

export async function createSlide(token: string, input: SlideInput) {
  const { slide } = await apiFetch<{ slide: HomeSlideAdmin }>("/admin/home/slides", { method: "POST", token, body: input });
  return slide;
}

export async function updateSlide(token: string, id: number, patch: Partial<SlideInput>) {
  const { slide } = await apiFetch<{ slide: HomeSlideAdmin }>(`/admin/home/slides/${id}`, { method: "PATCH", token, body: patch });
  return slide;
}

export async function deleteSlide(token: string, id: number): Promise<void> {
  await apiFetch(`/admin/home/slides/${id}`, { method: "DELETE", token });
}

export async function uploadSlideImage(token: string, file: File, onProgress?: (fraction: number) => void): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const { url } = await apiUpload<{ url: string }>("/admin/home/slides/image", form, { token, onProgress });
  return url;
}

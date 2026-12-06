import "server-only";

export interface PublicProductSpec {
  pipe_spec: string | null;
}

/**
 * Private pipe specifications are never exposed to public product pages.
 */
export async function getPublicProductSpec(
  productId?: string
): Promise<PublicProductSpec> {
  void productId;
  return { pipe_spec: null };
}

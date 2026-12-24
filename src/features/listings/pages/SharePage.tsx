import { isActiveRoom } from "@/lib/seo/inventory";
import { useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { SeoHelmet, SITE_URL } from "@/lib/seo";
import { useProperty } from "@/features/listings/hooks/useProperties";
import { EmptyState } from "@/components/ui/StateViews";
import { Skeleton } from "@/components/ui/Skeleton";

export function SharePage() {
  const { id } = useParams<{ id: string }>();
  const propertyId = Number(id);
  const navigate = useNavigate();
  const { data: property } = useProperty(propertyId);

  useEffect(() => {
    if (!Number.isNaN(propertyId) && propertyId > 0) {
      const timer = setTimeout(
        () => navigate(`/discover/${propertyId}`, { replace: true }),
        100
      );
      return () => clearTimeout(timer);
    }
  }, [navigate, propertyId]);

  if (!id || Number.isNaN(propertyId) || propertyId <= 0) {
    return (
      <div className="page-fade mx-auto max-w-7xl px-5 py-8 md:px-6">
        <EmptyState
          scene="house"
          title="Listing not found"
          description="This listing may have been removed or the URL is incorrect."
        />
      </div>
    );
  }

  const title = property ? `${property.title} · 360 Flatmates` : "View listing · 360 Flatmates";
  const description = property
    ? `View ${property.title} on 360 Flatmates.`
    : "View this listing on 360 Flatmates.";
  const canonicalUrl = `${SITE_URL}/discover/${id}`;
  const ogImage = property?.main_image_url ?? `${SITE_URL}/og-image.webp`;

  return (
    <>
      <SeoHelmet
        noindex={!property || !isActiveRoom(property)}
        title={title}
        description={description}
        canonicalUrl={canonicalUrl}
        ogImage={ogImage}
      />
      <div className="page-fade mx-auto max-w-7xl px-5 py-8 md:px-6">
        <div className="max-w-md">
          <Skeleton variant="listingCard" />
          <p className="mt-4 text-body-md text-ink-2">Redirecting to the listing...</p>
        </div>
      </div>
    </>
  );
}

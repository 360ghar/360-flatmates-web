import { isActiveRoom } from "@/lib/seo/inventory";
import { FullPageMessage } from "@/components/ui/FullPageMessage";
import { useParams } from "react-router";
import { SeoHelmet, SITE_URL, buildResidenceSchema } from "@/lib/seo";

import ListingDetailClient from "@/features/listings/components/ListingDetailClient";
import { useProperty } from "@/features/listings/hooks/useProperties";
import { formatLocation, formatRent } from "@/lib/utils";

export function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const propertyId = Number(id);

  const { data: property } = useProperty(propertyId);

  const url = `${SITE_URL}/discover/${id}`;

  if (property && !isActiveRoom(property) && window.location.pathname.startsWith("/discover/")) {
    return <>
      <SeoHelmet title="Room unavailable" canonicalUrl={url} noindex />
      <FullPageMessage scene="magnifier" title="Room unavailable" description="This room is no longer listed." action={<a href="/discover">Browse current rooms</a>} />
    </>;
  }
  const metaTitle = property?.title ?? "Listing Details";
  const metaDescription = property
    ? [
        property.title,
        formatLocation(property.locality, property.city),
        property.monthly_rent ? formatRent(property.monthly_rent) : undefined,
        property.bedrooms ? `${property.bedrooms} bed` : undefined,
        property.area_sqft ? `${property.area_sqft} sq ft` : undefined,
      ]
        .filter(Boolean)
        .join(", ") + ". Listing on 360 Flatmates."
    : "View room and flatmate listings on 360 Flatmates with compatibility scores, society vibe tags, and visit scheduling.";

  const breadcrumb = [
    { name: "Discover", item: `${SITE_URL}/discover` },
    { name: property?.title ?? "Listing", item: url },
  ];

  const listingLd = property && isActiveRoom(property)
    ? buildResidenceSchema({
        name: property.title,
        description: property.description ??
          (formatLocation(property.locality, property.city)
            ? `Listing in ${formatLocation(property.locality, property.city)}`
            : "Listing"),
        url,
        image: property.main_image_url ?? undefined,
        monthlyRent: property.monthly_rent,
        locality: property.locality ?? undefined,
        city: property.city ?? undefined,
        bedrooms: property.bedrooms ?? undefined,
        areaSqft: property.area_sqft ?? undefined,
      })
    : null;

  return (
    <>
      <SeoHelmet
        noindex={!window.location.pathname.startsWith("/discover/") || !property || !isActiveRoom(property)}
        title={metaTitle}
        description={metaDescription}
        canonicalUrl={url}
        ogImage={property?.main_image_url ?? undefined}
        breadcrumb={breadcrumb}
        jsonLd={listingLd ?? undefined}
      />
      <ListingDetailClient />
    </>
  );
}

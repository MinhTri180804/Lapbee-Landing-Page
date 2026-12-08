import type { ContactInfo } from '@/components/layout/types';
import type { SiteSettings } from '@/content';

/** Thông tin liên hệ cho Header/Footer/menu từ SiteSettings của content layer. */
export function toContactInfo(site: SiteSettings): ContactInfo {
  return {
    phone: site.phone,
    address: site.address,
    mapUrl: site.mapUrl,
    hours: site.hours,
    openingHours: site.openingHours,
  };
}

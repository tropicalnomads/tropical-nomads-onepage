'use client';

import { Plus } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import type { ManagedParty } from 'tropical-nomads-api/parties';
import { beginEventAction } from '../admin/actions';
import { adminText } from '../i18n/copy';
import { shopText } from '../i18n/shop-copy';
import { useLanguage } from '../i18n/provider';
import type { ShopCatalogProduct } from '../shop/catalog';
import type { ShopImageSources } from '../shop/images';
import { AdminFrame, type AdminTab } from './AdminFrame';
import { AdminEventList, type ArchiveShow } from './AdminEventList';
import { AdminShopOrders } from './AdminShopOrders';
import { PendingIcon } from './admin/RequestPending';
import { Button } from './ui/Button';

function addLabel(language: Parameters<typeof adminText>[0], tab: AdminTab): string {
  switch (tab) {
    case 'events':
      return adminText(language, 'newEvent');
    case 'shop':
      return shopText(language, 'addProduct');
    case 'orders':
      return adminText(language, 'ordersTab');
    default: {
      const unexpected: never = tab;
      return unexpected;
    }
  }
}

function addHref(tab: AdminTab): string | undefined {
  switch (tab) {
    case 'events':
      return '/admin/events/new';
    case 'shop':
      return '/admin/shop/new';
    case 'orders':
      return undefined;
    default: {
      const unexpected: never = tab;
      return unexpected;
    }
  }
}

function NewEventButton() {
  const { language } = useLanguage();
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="max-md:gap-1.5 max-md:whitespace-nowrap max-md:px-2.5"
      icon={<PendingIcon pending={pending}><Plus size={18} aria-hidden="true" /></PendingIcon>}>
      {adminText(language, 'newEvent')}
    </Button>
  );
}

export function AdminHub({
  tab,
  parties,
  products,
  archive = [],
  imageSources = {},
}: {
  tab: AdminTab;
  parties: readonly ManagedParty[];
  products: readonly ShopCatalogProduct[];
  archive?: readonly ArchiveShow[];
  imageSources?: ShopImageSources;
}) {
  const { language } = useLanguage();
  const href = addHref(tab);

  return (
    <AdminFrame
      tab={tab}
      action={
        tab === 'events' ? (
          <form action={beginEventAction} className="shrink-0">
            <NewEventButton />
          </form>
        ) : href ? (
          <Button href={href} className="max-md:gap-1.5 max-md:px-3" icon={<Plus size={18} className="shrink-0" aria-hidden="true" />}>
            {addLabel(language, tab)}
          </Button>
        ) : undefined
      }
    >
      {tab === 'events' && <AdminEventList parties={parties} archive={archive} />}
      {tab === 'shop' && <AdminShopOrders products={products} imageSources={imageSources} />}
    </AdminFrame>
  );
}

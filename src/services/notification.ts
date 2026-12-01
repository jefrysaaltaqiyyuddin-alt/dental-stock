import { createClient } from '@/lib/supabase/client';
import type { ItemWithStock, NotificationRecord } from '@/types/database';
import { isDamagedCondition } from '@/utils/format';

export async function fetchNotifications(): Promise<NotificationRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('notifications')
    .select(
      `
      *,
      item:items (
        id,
        item_code,
        name,
        unit,
        condition
      )
    `
    )
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(error.message || 'Gagal memuat notifikasi.');
  }

  return (data || []) as NotificationRecord[];
}

export async function markNotificationRead(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id);

  if (error) {
    throw new Error(error.message || 'Gagal menandai notifikasi sudah dibaca.');
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('is_read', false);

  if (error) {
    throw new Error(error.message || 'Gagal menandai seluruh notifikasi.');
  }
}

export async function fetchProblematicItems(): Promise<{
  outOfStock: ItemWithStock[];
  lowStock: ItemWithStock[];
  damaged: ItemWithStock[];
  safe: ItemWithStock[];
}> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('items_with_stock')
    .select('*')
    .eq('is_active', true)
    .order('current_stock', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Gagal memeriksa status stok barang.');
  }

  const items = (data || []) as ItemWithStock[];
  const outOfStock = items.filter((i) => i.current_stock <= 0);
  const lowStock = items.filter((i) => i.current_stock > 0 && i.current_stock <= i.minimum_stock);
  const damaged = items.filter((i) => isDamagedCondition(i.condition));
  const safe = items.filter(
    (i) => i.current_stock > i.minimum_stock && !isDamagedCondition(i.condition)
  );

  return { outOfStock, lowStock, damaged, safe };
}

import { BrandLoader } from '@/components/BrandLoader';

export default function AdminLoading() {
  return (
    <BrandLoader
      fullScreen
      label="অ্যাডমিন প্যানেল লোড হচ্ছে..."
      sublabel="অনুগ্রহ করে একটু অপেক্ষা করুন"
    />
  );
}

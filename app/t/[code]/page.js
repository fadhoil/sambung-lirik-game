import { redirect } from 'next/navigation';

// Link pendek untuk TV: domain/t/KODE
export default function T({ params }) {
  redirect(`/room/${params.code.toUpperCase()}/tv`);
}

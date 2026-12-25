import { useLayoutEffect, useRef } from "react";

/**
 * Penulisan tetap berjalan walau komponennya sudah ditutup. Nilainya false sesudah itu.
 *
 * Berubah bersamaan dengan hilangnya layar. Dengan `useEffect` biasa, React baru menjalankannya
 * sesudah layar berikutnya tampil, dan jawaban yang datang di sela itu ditaruh di layar yang sudah
 * tidak ada.
 */
export function useIsOpen() {
  const isOpen = useRef(true);
  useLayoutEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);
  return isOpen;
}

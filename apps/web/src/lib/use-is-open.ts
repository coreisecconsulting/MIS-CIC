import { useEffect, useRef } from "react";

/** Penulisan tetap berjalan walau komponennya sudah ditutup. Nilainya false sesudah itu. */
export function useIsOpen() {
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);
  return isOpen;
}

import { screen } from "@testing-library/react";

/**
 * Membuka Beranda, dan menjalankan `answer` tepat saat layarnya berganti: sesudah layar lama hilang,
 * tetapi sebelum React menjalankan pekerjaan yang ditundanya. Di browser, jawaban server bisa datang
 * di sela itu. `act()` menutup sela itu, jadi perpindahannya sengaja tidak dibungkus.
 */
export async function answerWhileLeaving(
  router: { navigate: (to: string) => Promise<void> },
  answer: () => Promise<unknown>,
): Promise<void> {
  const answered = new Promise<void>((resolve, reject) => {
    const watch = new MutationObserver(() => {
      if (!screen.queryByRole("heading", { name: /Selamat datang/ })) return;
      watch.disconnect();
      answer().then(() => resolve(), reject);
    });
    watch.observe(document.body, { childList: true, subtree: true });
  });
  void router.navigate("/app");
  await answered;
}

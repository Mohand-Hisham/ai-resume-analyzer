import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore/lite";
import { toCvData } from "./cv";
import { firebase } from "./firebase";
import type { Analysis, CvDoc } from "./types";

type Kind = "reviews" | "previews" | "cvs";

const parse = (v: unknown): Record<string, any> | null => {
  try {
    const o = typeof v === "string" ? JSON.parse(v) : null;
    return o && typeof o === "object" ? o : null;
  } catch {
    return null;
  }
};

export function readAnalysis(v: unknown): Analysis | null {
  const o = parse(v);
  return o?.id && o.report ? (o as Analysis) : null;
}

export function readCv(v: unknown): CvDoc | null {
  const o = parse(v);
  if (!o?.id) return null;
  return {
    id: o.id,
    name: o.name || "Untitled CV",
    createdAt: o.createdAt ?? 0,
    updatedAt: o.updatedAt ?? 0,
    data: toCvData(o.data),
    job: o.job ?? null,
  };
}

/** Records live under users/{uid}, which firestore.rules keeps private. */
function records(kind: Kind) {
  const { auth, db } = firebase();
  if (!auth.currentUser) throw new Error("Sign in again to continue.");
  return collection(db, "users", auth.currentUser.uid, kind);
}
const get = async (kind: Kind, id: string): Promise<unknown> => (await getDoc(doc(records(kind), id))).data()?.value;
const put = async (kind: Kind, id: string, value: string) => setDoc(doc(records(kind), id), { value });
const remove = async (kind: Kind, id: string) => deleteDoc(doc(records(kind), id));
async function all<T>(kind: Kind, read: (v: unknown) => T | null): Promise<T[]> {
  const found = await getDocs(records(kind));
  return found.docs.map((d) => read(d.data().value)).filter((x): x is Awaited<T> & T => x !== null);
}

export const listAnalyses = async () =>
  (await all("reviews", readAnalysis)).sort((a, b) => b.createdAt - a.createdAt);
export const getAnalysis = async (id: string) => readAnalysis(await get("reviews", id));
export const saveAnalysis = (a: Analysis) => put("reviews", a.id, JSON.stringify(a));
export const deleteAnalysis = async (a: Analysis) => {
  await remove("previews", a.id);
  await remove("reviews", a.id);
};

/** Page pictures are kept apart so that lists stay small. */
export const savePreview = (id: string, dataUrl: string) => put("previews", id, dataUrl);
export async function getPreview(id: string): Promise<string> {
  const v = await get("previews", id);
  return typeof v === "string" && v.startsWith("data:image/") ? v : "";
}

export const listCvs = async () =>
  (await all("cvs", readCv)).sort((a, b) => b.updatedAt - a.updatedAt);
export const getCv = async (id: string) => readCv(await get("cvs", id));
export const saveCv = (cv: CvDoc) => put("cvs", cv.id, JSON.stringify(cv));
export const deleteCv = (id: string) => remove("cvs", id);

export async function deleteEverything() {
  for (const kind of ["previews", "reviews", "cvs"] as const)
    for (const d of (await getDocs(records(kind))).docs) await deleteDoc(d.ref);
}

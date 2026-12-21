"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import StudentForm, {
  type StudentBatchOption,
  type StudentCourseOption,
  type StudentFormValues,
} from "@/components/admin/StudentForm";
import { FaIcon } from "@/components/admin/FaIcon";
import { apiFetch } from "@/lib/api";

export default function StudentsEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [courses, setCourses] = useState<StudentCourseOption[]>([]);
  const [batches, setBatches] = useState<StudentBatchOption[]>([]);
  const [initialValues, setInitialValues] = useState<StudentFormValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<Record<string, unknown>>(`/admin/students/${params.id}`, { authRole: "admin" }),
      apiFetch<StudentCourseOption[]>("/admin/courses?per_page=100", { authRole: "admin" }),
      apiFetch<StudentBatchOption[]>("/admin/batches?per_page=100", { authRole: "admin" }),
    ])
      .then(([sRes, cRes, bRes]) => {
        const s = sRes.data || {};
        setCourses(Array.isArray(cRes.data) ? cRes.data : []);
        setBatches(Array.isArray(bRes.data) ? bRes.data : []);
        setInitialValues({
          course_id: s.course_id ? String(s.course_id) : "",
          branch_id: s.branch_id ? String(s.branch_id) : "",
          batch_id: s.batch_id ? String(s.batch_id) : "",
          sname: String(s.sname || ""),
          gender: s.gender ? String(s.gender) : "",
          dob: s.dob ? String(s.dob).slice(0, 10) : "",
          bloodgroup: s.bloodgroup ? String(s.bloodgroup) : "",
          religion: s.religion ? String(s.religion) : "",
          height: String(s.height || ""),
          weight: String(s.weight || ""),
          phone: String(s.phone || ""),
          nid: String(s.nid || ""),
          last_school: String(s.last_school || ""),
          f_name: String(s.f_name || ""),
          f_phone: String(s.f_phone || ""),
          m_name: String(s.m_name || ""),
          m_phone: String(s.m_phone || ""),
          g_name: String(s.g_name || ""),
          g_phone: String(s.g_phone || ""),
          rel_g: String(s.rel_g || ""),
          discount: String(s.discount ?? "0"),
          course_fee: String(s.course_fee ?? ""),
          ref: String(s.ref || ""),
          admission_date: s.admission_date ? String(s.admission_date).slice(0, 10) : "",
          IsActive: String(s.IsActive ?? "1"),
          existingImage: s.image ? String(s.image) : null,
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load student."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleUpdate(fd: FormData) {
    await apiFetch(`/admin/students/${params.id}`, { method: "POST", body: fd, authRole: "admin" });
    router.push(`/admin/students/${params.id}/view`);
  }

  return (
    <AdminShell activeKey="students">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="pencil-simple" className="me-2" />Edit Student{initialValues?.sname ? ` : ${initialValues.sname}` : ""}
        </h1>
        <div className="d-flex gap-2">
          <Link href={`/admin/students/${params.id}/view`} className="btn btn-info text-white">
            View Profile
          </Link>
          <Link href="/admin/students" className="btn btn-secondary">
            All Students
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-lg-10 mx-auto">
          {loading ? (
            <div className="tile p-4 text-center text-muted">Loading...</div>
          ) : initialValues ? (
            <StudentForm
              mode="edit"
              initialValues={initialValues}
              courses={courses}
              batches={batches}
              onSubmit={handleUpdate}
            />
          ) : null}
        </div>
      </div>
    </AdminShell>
  );
}

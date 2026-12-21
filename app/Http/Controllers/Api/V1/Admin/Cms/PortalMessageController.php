<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Batchs;
use App\Models\Courses;
use App\Models\PortalMessage;
use App\Models\Students;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PortalMessageController extends Controller
{
    use ApiResponseTrait;

    private function resolveTargetLabel(string $type, int $id, array $studentsMap, array $coursesMap, array $batchesMap): string
    {
        return match ($type) {
            'student' => 'Student #' . $id . ' — ' . ($studentsMap[$id] ?? 'Unknown'),
            'course' => 'Course: ' . ($coursesMap[$id] ?? ('#' . $id)),
            'batch' => 'Batch: ' . ($batchesMap[$id] ?? ('#' . $id)),
            default => ucfirst($type) . ' #' . $id,
        };
    }

    public function index(Request $request): JsonResponse
    {
        $query = PortalMessage::query()
            ->whereNull('deleted_at')
            ->whereNull('parent_id');

        if ($request->filled('target_type') && in_array($request->get('target_type'), ['student', 'course', 'batch'], true)) {
            $query->where('target_type', $request->get('target_type'));
        }
        if ($request->filled('target_id') && ctype_digit((string) $request->get('target_id'))) {
            $query->where('target_id', (int) $request->get('target_id'));
        }
        if ($request->boolean('unread_only')) {
            $query->whereExists(function ($sub) {
                $sub->select(DB::raw(1))
                    ->from('portal_messages as r')
                    ->whereColumn('r.parent_id', 'portal_messages.id')
                    ->where('r.sender_type', 'student')
                    ->whereNull('r.admin_read_at')
                    ->whereNull('r.deleted_at');
            });
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like) {
                $q->where('subject', 'LIKE', $like)
                    ->orWhere('body', 'LIKE', $like);
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $paginator = $query->orderByDesc('updated_at')->orderByDesc('id')->paginate($perPage);
        $items = collect($paginator->items());

        $threadIds = $items->pluck('id')->all();
        $replyStats = [];
        if (!empty($threadIds)) {
            $replyStats = DB::table('portal_messages')
                ->select([
                    'parent_id',
                    DB::raw('COUNT(*) as replies_count'),
                    DB::raw("SUM(CASE WHEN sender_type = 'student' AND admin_read_at IS NULL THEN 1 ELSE 0 END) as unread_replies_count"),
                    DB::raw('MAX(created_at) as last_reply_at'),
                ])
                ->whereIn('parent_id', $threadIds)
                ->whereNull('deleted_at')
                ->groupBy('parent_id')
                ->get()
                ->keyBy('parent_id')
                ->all();
        }

        $studentIds = $items->where('target_type', 'student')->pluck('target_id')->unique()->all();
        $studentsMap = !empty($studentIds)
            ? DB::table('students')->whereIn('id', $studentIds)->pluck('sname', 'id')->all()
            : [];
        $coursesMap = DB::table('courses')->whereNull('deleted_at')->pluck('name', 'id')->all();
        $batchesMap = DB::table('batchs')->whereNull('deleted_at')->pluck('batchnum', 'id')->all();
        $adminsMap = DB::table('admins')->pluck('name', 'id')->all();

        $formatted = $items->map(function (PortalMessage $m) use ($replyStats, $studentsMap, $coursesMap, $batchesMap, $adminsMap) {
            $stat = $replyStats[$m->id] ?? null;
            $arr = $m->toArray();
            $arr['sender_name'] = $m->sender_type === 'admin'
                ? ($adminsMap[$m->sender_id] ?? 'Admin')
                : ($studentsMap[$m->sender_id] ?? ('Student #' . $m->sender_id));
            $arr['target_label'] = $this->resolveTargetLabel($m->target_type, (int) $m->target_id, $studentsMap, $coursesMap, $batchesMap);
            $arr['replies_count'] = (int) ($stat->replies_count ?? 0);
            $arr['unread_replies_count'] = (int) ($stat->unread_replies_count ?? 0);
            $arr['last_activity_at'] = $stat->last_reply_at ?? $m->created_at;
            return $arr;
        })->values();

        $totalUnreadReplies = PortalMessage::whereNull('deleted_at')
            ->where('sender_type', 'student')
            ->whereNull('admin_read_at')
            ->count();

        return $this->apiSuccess($formatted, 'Portal messages fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'total_unread_replies' => $totalUnreadReplies,
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $root = PortalMessage::whereNull('deleted_at')->whereNull('parent_id')->find($id);
        if (!$root) {
            return $this->apiError('Message thread not found.', 404);
        }

        // Mark student replies in this thread as read by admin
        PortalMessage::where('parent_id', $root->id)
            ->where('sender_type', 'student')
            ->whereNull('admin_read_at')
            ->update(['admin_read_at' => now()]);

        $replies = PortalMessage::whereNull('deleted_at')
            ->where('parent_id', $root->id)
            ->orderBy('id')
            ->get();

        $adminIds = collect([$root])->merge($replies)->where('sender_type', 'admin')->pluck('sender_id')->unique()->all();
        $stuIds = collect([$root])->merge($replies)->where('sender_type', 'student')->pluck('sender_id')->unique()->all();
        if ($root->target_type === 'student') {
            $stuIds[] = $root->target_id;
        }
        $adminsMap = !empty($adminIds) ? Admin::whereIn('id', $adminIds)->pluck('name', 'id')->all() : [];
        $studentsMap = !empty($stuIds) ? Students::whereIn('id', array_unique($stuIds))->pluck('sname', 'id')->all() : [];
        $coursesMap = $root->target_type === 'course' ? Courses::where('id', $root->target_id)->pluck('name', 'id')->all() : [];
        $batchesMap = $root->target_type === 'batch' ? Batchs::where('id', $root->target_id)->pluck('batchnum', 'id')->all() : [];

        $hydrate = function (PortalMessage $m) use ($adminsMap, $studentsMap) {
            $arr = $m->toArray();
            $arr['sender_name'] = $m->sender_type === 'admin'
                ? ($adminsMap[$m->sender_id] ?? 'Admin')
                : ('#' . $m->sender_id . ' ' . ($studentsMap[$m->sender_id] ?? 'Student'));
            return $arr;
        };

        $rootArr = $hydrate($root);
        $rootArr['target_label'] = $this->resolveTargetLabel($root->target_type, (int) $root->target_id, $studentsMap, $coursesMap, $batchesMap);
        $rootArr['replies'] = $replies->map($hydrate)->values();

        return $this->apiSuccess($rootArr, 'Message thread fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'target_type' => 'required|in:student,course,batch',
            'target_id' => 'required|integer|min:1',
            'subject' => 'required|string|max:191',
            'body' => 'required|string|max:5000',
        ]);

        $targetType = $validated['target_type'];
        $targetId = (int) $validated['target_id'];

        $exists = match ($targetType) {
            'student' => Students::whereNull('deleted_at')->where('id', $targetId)->exists(),
            'course' => Courses::whereNull('deleted_at')->where('id', $targetId)->exists(),
            'batch' => Batchs::whereNull('deleted_at')->where('id', $targetId)->exists(),
        };
        if (!$exists) {
            return $this->apiError('Selected recipient does not exist.', 422, [
                'target_id' => ['Selected ' . $targetType . ' was not found.'],
            ]);
        }

        $msg = PortalMessage::create([
            'parent_id' => null,
            'sender_type' => 'admin',
            'sender_id' => (int) ($request->user()?->id ?? 1),
            'target_type' => $targetType,
            'target_id' => $targetId,
            'subject' => trim(strip_tags($validated['subject'])),
            'body' => trim(strip_tags($validated['body'])),
            'admin_read_at' => now(),
        ]);

        return $this->apiSuccess($msg, 'Message sent successfully.', 201);
    }

    public function reply(Request $request, int|string $id): JsonResponse
    {
        $root = PortalMessage::whereNull('deleted_at')->whereNull('parent_id')->find($id);
        if (!$root) {
            return $this->apiError('Message thread not found.', 404);
        }

        $validated = $request->validate([
            'body' => 'required|string|max:5000',
        ]);

        $reply = PortalMessage::create([
            'parent_id' => $root->id,
            'sender_type' => 'admin',
            'sender_id' => (int) ($request->user()?->id ?? 1),
            'target_type' => $root->target_type,
            'target_id' => $root->target_id,
            'subject' => 'Re: ' . $root->subject,
            'body' => trim(strip_tags($validated['body'])),
            'admin_read_at' => now(),
        ]);

        $root->touch();

        return $this->apiSuccess($reply, 'Reply sent successfully.', 201);
    }

    public function destroy(int|string $id): JsonResponse
    {
        $root = PortalMessage::whereNull('deleted_at')->whereNull('parent_id')->find($id);
        if (!$root) {
            return $this->apiError('Message thread not found.', 404);
        }
        PortalMessage::where('parent_id', $root->id)->delete();
        $root->delete();
        return $this->apiSuccess(null, 'Message thread deleted successfully.');
    }
}

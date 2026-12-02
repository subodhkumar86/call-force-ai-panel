<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = AuditLog::query()->with('user:id,name,email,role');

        if ($action = trim((string) $request->input('action', ''))) {
            $query->where('action', 'like', "%{$action}%");
        }

        return response()->json($query->orderByDesc('id')->paginate(25));
    }
}

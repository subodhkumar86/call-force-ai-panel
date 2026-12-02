<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AgentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Agent::query()->with('organization:id,name,status');

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        if (in_array($request->input('status'), ['active', 'inactive'], true)) {
            $query->where('status', $request->input('status'));
        }

        if (in_array($request->input('direction'), ['inbound', 'outbound'], true)) {
            $query->where('direction', $request->input('direction'));
        }

        if (in_array($request->input('call_type'), ['sip', 'web'], true)) {
            $query->where('call_type', $request->input('call_type'));
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone_number', 'like', "%{$search}%");
            });
        }

        $perPage = min(100, max(5, (int) $request->input('per_page', 15)));

        return response()->json($query->orderByDesc('id')->paginate($perPage));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'organization_id' => ['required', 'exists:organizations,id'],
            'name' => ['required', 'string', 'max:255'],
            'phone_number' => ['nullable', 'string', 'max:32'],
            'voice' => ['required', 'string', 'max:64'],
            'languages' => ['required', 'array', 'min:1'],
            'languages.*' => ['string', 'max:16'],
            'direction' => ['required', 'in:inbound,outbound'],
            'call_type' => ['required', 'in:sip,web'],
            'status' => ['sometimes', 'in:active,inactive'],
            'call_transfer_settings' => ['nullable', 'array'],
            'call_transfer_settings.enabled' => ['sometimes', 'boolean'],
            'call_transfer_settings.target_number' => ['nullable', 'string', 'max:32'],
            'call_transfer_settings.condition' => ['nullable', 'string', 'max:255'],
            'call_transfer_settings.timeout_seconds' => ['nullable', 'integer', 'min:5', 'max:120'],
        ]);

        $agent = Agent::create($data);
        AuditLogger::log($request, 'agent.created', $agent, ['name' => $agent->name]);

        return response()->json(['agent' => $agent->load('organization:id,name')], 201);
    }

    public function show(Agent $agent): JsonResponse
    {
        return response()->json(['agent' => $agent->load('organization:id,name')]);
    }

    public function update(Request $request, Agent $agent): JsonResponse
    {
        $data = $request->validate([
            'organization_id' => ['sometimes', 'exists:organizations,id'],
            'name' => ['sometimes', 'string', 'max:255'],
            'phone_number' => ['nullable', 'string', 'max:32'],
            'voice' => ['sometimes', 'string', 'max:64'],
            'languages' => ['sometimes', 'array', 'min:1'],
            'languages.*' => ['string', 'max:16'],
            'direction' => ['sometimes', 'in:inbound,outbound'],
            'call_type' => ['sometimes', 'in:sip,web'],
            'status' => ['sometimes', 'in:active,inactive'],
            'call_transfer_settings' => ['nullable', 'array'],
        ]);

        $agent->update($data);
        AuditLogger::log($request, 'agent.updated', $agent, $data);

        return response()->json(['agent' => $agent->fresh()->load('organization:id,name')]);
    }

    public function destroy(Request $request, Agent $agent): JsonResponse
    {
        $agent->delete();
        AuditLogger::log($request, 'agent.deleted', $agent);

        return response()->json(['message' => 'Agent deleted.']);
    }
}

<?php

namespace App\Http\Controllers\Api\V1\Admin\Hr;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Teachers;

class StaffController extends BaseAdminCrudController
{
    protected string $model = Teachers::class;
    protected string $resourceName = 'Staff';
    protected array $searchColumns = ['stuffid', 'name', 'phone', 'email', 'designation', 'department'];
    protected array $imageFields = ['image' => 'uploads/staff'];

    protected function storeRules(): array
    {
        return [
            'user_id' => 'nullable|integer',
            'stuffid' => 'required|string|max:100',
            'name' => 'required|string|max:191',
            'fname' => 'required|string|max:191',
            'mname' => 'required|string|max:191',
            'gender' => 'required|string|max:50',
            'dob' => 'nullable|string|max:50',
            'bloodgroup' => 'nullable|string|max:20',
            'religion' => 'required|string|max:50',
            'maritalStatus' => 'required|string|max:50',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:191',
            'nid' => 'nullable|string|max:100',
            'education' => 'nullable|string|max:255',
            'subject' => 'nullable|string|max:191',
            'designation' => 'nullable|string|max:191',
            'department' => 'nullable|string|max:191',
            'salary' => 'nullable|numeric',
            'contactType' => 'nullable|string|max:100',
            'shift' => 'nullable|string|max:100',
            'exprience' => 'nullable|string|max:255',
            'link1' => 'nullable|string|max:255',
            'link2' => 'nullable|string|max:255',
            'link3' => 'nullable|string|max:255',
            'link4' => 'nullable|string|max:255',
            'address' => 'nullable|string',
            'image' => 'nullable|image|max:5120',
            'joiningdate' => 'required|string|max:50',
            'ComCourse' => 'nullable|string|max:255',
            'nStd' => 'nullable|integer',
            'rating' => 'nullable|numeric',
            'review' => 'nullable|string',
            'isTeacher' => 'nullable|boolean',
            'IsFeatured' => 'nullable|boolean',
            'IsActive' => 'nullable|boolean',
            'bio' => 'nullable|string',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        $rules = $this->storeRules();
        foreach (['stuffid', 'name', 'fname', 'mname', 'gender', 'religion', 'maritalStatus', 'joiningdate'] as $req) {
            $rules[$req] = str_replace('required|', 'sometimes|required|', $rules[$req]);
        }
        return $rules;
    }
}

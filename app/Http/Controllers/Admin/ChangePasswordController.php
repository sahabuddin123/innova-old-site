<?php

namespace App\Http\Controllers\Admin;
use Auth;
use Illuminate\Http\Request;
use App\Http\Controllers\Controller;
use Illuminate\Foundation\Auth\AuthenticatesUsers;
use App\Models\Admin;
use Illuminate\Support\Facades\Input;
use Illuminate\Support\Facades\Hash;
class ChangePasswordController extends Controller
{
    use AuthenticatesUsers;

    /**
     * Where to redirect admins after login.
     *
     * @var string
     */
   

    /**
     * Create a new controller instance.
     *
     * @return void
     */
    public function __construct()
    {
        $this->middleware('auth:admin');
    }

    /**
     * @return \Illuminate\Contracts\View\Factory|\Illuminate\View\View
     */
    public function showChangePasswordForm(){
        return view('admin.auth.changepassword');
    }

    /**
     * @param Request $request
     * @return \Illuminate\Http\RedirectResponse
     * @throws \Illuminate\Validation\ValidationException
     */
    public function changePassword(Request $request){
        $request->validate([
            'current-password' => 'required|string',
            'new-password' => 'required|string|min:8|confirmed',
        ]);

        $admin = Auth::guard('admin')->user();
        if (!$admin) {
            return redirect()->route('admin.login');
        }

        if (Hash::check($request->input('current-password'), $admin->password)) {
            $updated = Admin::where('id', $admin->id)->update([
                'password' => Hash::make($request->input('new-password')),
            ]);

            if ($updated) {
                return redirect()->back()->with("success", "Password changed successfully !");
            }

            return redirect()->back()->with("error", "Ops! Please Try Again");
        }

        return redirect()->back()->with("error", "Your current password does not matches with the password you provided. Please Try Again");
    }



}

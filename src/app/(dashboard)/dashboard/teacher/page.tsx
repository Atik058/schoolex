import { getCurrentUser } from "@/src/modules/auth/services/auth.service";

export default async function Page() {

    const user = await getCurrentUser();
    return (
        <div>
            <h1>Teacjer dashboard</h1>
            <p>Welcome, {user?.username}</p>
        </div>
    );
}
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";

export function DeleteAccount() {
  const [password, setPassword] = useState("");
  const remove = useMutation({
    mutationFn: async () => { await apiRequest("DELETE", "/api/auth/account", { password }); },
    onSuccess: () => { window.location.href = "/"; },
  });

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-destructive">Delete account</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>This permanently removes your account and all your financial records. Enter your password to confirm.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); remove.mutate(); }}>
          <Input type="password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {remove.isError && <p className="text-sm text-destructive">Could not delete the account. Check your password.</p>}
          <Button type="submit" variant="destructive" className="w-full" disabled={!password || remove.isPending}>Delete everything</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { useListAlertContacts, useCreateAlertContact, useDeleteAlertContact, useUpdateAlertContact, getListAlertContactsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Trash2, Plus, Mail, MessageSquare, Webhook } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { format } from "date-fns";

export default function AlertContacts() {
  const { data: contacts, isLoading } = useListAlertContacts();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createContact = useCreateAlertContact();
  const updateContact = useUpdateAlertContact();
  const deleteContact = useDeleteAlertContact();

  const [isCreating, setIsCreating] = useState(false);
  const [newContact, setNewContact] = useState({ name: "", type: "email" as any, target: "" });

  const getIcon = (type: string) => {
    switch(type) {
      case "email": return <Mail className="h-4 w-4" />;
      case "slack": return <MessageSquare className="h-4 w-4" />;
      case "webhook": return <Webhook className="h-4 w-4" />;
      default: return <Mail className="h-4 w-4" />;
    }
  };

  const handleCreate = () => {
    if (!newContact.name || !newContact.target) {
      toast({ title: "Name and target are required", variant: "destructive" });
      return;
    }
    
    createContact.mutate({ data: { ...newContact, enabled: true } }, {
      onSuccess: () => {
        toast({ title: "Contact added" });
        setIsCreating(false);
        setNewContact({ name: "", type: "email", target: "" });
        queryClient.invalidateQueries({ queryKey: getListAlertContactsQueryKey() });
      }
    });
  };

  const handleToggle = (id: number, enabled: boolean) => {
    updateContact.mutate({ id, data: { enabled } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAlertContactsQueryKey() });
      }
    });
  };

  const handleDelete = (id: number) => {
    deleteContact.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Contact removed" });
        queryClient.invalidateQueries({ queryKey: getListAlertContactsQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Alert Contacts</h1>
          <p className="text-muted-foreground mt-1 text-sm">Configure where notifications are sent when incidents occur.</p>
        </div>
        <Button onClick={() => setIsCreating(true)} disabled={isCreating} className="gap-2">
          <Plus className="h-4 w-4" /> Add Contact
        </Button>
      </div>

      <Card className="border-muted shadow-md">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Enabled</TableHead>
                <TableHead className="text-right pr-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isCreating && (
                <TableRow className="bg-muted/10">
                  <TableCell className="pl-6">
                    <Input 
                      placeholder="e.g. Ops Team" 
                      className="h-8"
                      value={newContact.name}
                      onChange={e => setNewContact({...newContact, name: e.target.value})}
                      autoFocus
                    />
                  </TableCell>
                  <TableCell>
                    <Select value={newContact.type} onValueChange={(v: any) => setNewContact({...newContact, type: v})}>
                      <SelectTrigger className="h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="slack">Slack</SelectItem>
                        <SelectItem value="webhook">Webhook</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input 
                      placeholder="ops@example.com" 
                      className="h-8 font-mono text-sm"
                      value={newContact.target}
                      onChange={e => setNewContact({...newContact, target: e.target.value})}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch checked={true} disabled />
                  </TableCell>
                  <TableCell className="text-right pr-6 space-x-2">
                    <Button size="sm" variant="ghost" onClick={() => setIsCreating(false)}>Cancel</Button>
                    <Button size="sm" onClick={handleCreate} disabled={createContact.isPending}>Save</Button>
                  </TableCell>
                </TableRow>
              )}
              
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="h-24 text-center"><div className="animate-pulse">Loading...</div></TableCell></TableRow>
              ) : contacts?.length === 0 && !isCreating ? (
                <TableRow><TableCell colSpan={5} className="h-32 text-center text-muted-foreground">No alert contacts configured.</TableCell></TableRow>
              ) : (
                contacts?.map(contact => (
                  <TableRow key={contact.id}>
                    <TableCell className="pl-6 font-medium">{contact.name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-muted-foreground capitalize text-sm">
                        {getIcon(contact.type)} {contact.type}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm max-w-[300px] truncate">{contact.target}</TableCell>
                    <TableCell>
                      <Switch 
                        checked={contact.enabled} 
                        onCheckedChange={(checked) => handleToggle(contact.id, checked)}
                      />
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => handleDelete(contact.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

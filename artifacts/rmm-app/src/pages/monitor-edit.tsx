import { useParams, useLocation } from "wouter";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetMonitor, useUpdateMonitor, getListMonitorsQueryKey, getGetMonitorQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useEffect } from "react";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  type: z.enum(["https", "tcp", "icmp", "udp", "smtp", "imap"]),
  target: z.string().min(1, "Target is required"),
  port: z.string().optional(),
  intervalSeconds: z.coerce.number().min(30, "Minimum interval is 30 seconds"),
  timeoutMs: z.coerce.number().min(1000, "Minimum timeout is 1000ms"),
  config: z.object({
    expectedStatusCode: z.coerce.number().optional().or(z.literal("")),
    keyword: z.string().optional(),
    followRedirects: z.boolean().default(true),
    smtpHelo: z.string().optional(),
    tlsEnabled: z.boolean().default(false),
  }).optional(),
});

type FormValues = z.infer<typeof formSchema>;

export default function MonitorEdit() {
  const params = useParams();
  const id = parseInt(params.id || "0", 10);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: monitor, isLoading } = useGetMonitor(id, {
    query: { enabled: !!id, queryKey: getGetMonitorQueryKey(id) },
  });

  const updateMonitor = useUpdateMonitor();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      type: "https",
      target: "",
      port: "",
      intervalSeconds: 60,
      timeoutMs: 5000,
      config: { followRedirects: true, tlsEnabled: false },
    },
  });

  // Populate form once monitor data arrives
  useEffect(() => {
    if (!monitor) return;
    form.reset({
      name: monitor.name,
      type: monitor.type as FormValues["type"],
      target: monitor.target,
      port: monitor.port != null ? String(monitor.port) : "",
      intervalSeconds: monitor.intervalSeconds,
      timeoutMs: monitor.timeoutMs,
      config: {
        expectedStatusCode: monitor.config?.expectedStatusCode ?? undefined,
        keyword: monitor.config?.keyword ?? "",
        followRedirects: monitor.config?.followRedirects ?? true,
        smtpHelo: monitor.config?.smtpHelo ?? "",
        tlsEnabled: monitor.config?.tlsEnabled ?? false,
      },
    });
  }, [monitor, form]);

  const watchType = form.watch("type");

  const onSubmit = (values: FormValues) => {
    const data = {
      ...values,
      port: values.port ? parseInt(values.port, 10) : null,
      config: {
        ...values.config,
        expectedStatusCode: values.config?.expectedStatusCode
          ? Number(values.config.expectedStatusCode)
          : null,
        keyword: values.config?.keyword || null,
        smtpHelo: values.config?.smtpHelo || null,
      },
    };

    updateMonitor.mutate(
      { id, data: data as any },
      {
        onSuccess: () => {
          toast({ title: "Monitor updated successfully" });
          queryClient.invalidateQueries({ queryKey: getListMonitorsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMonitorQueryKey(id) });
          setLocation(`/monitors/${id}`);
        },
        onError: () => {
          toast({ title: "Failed to update monitor", variant: "destructive" });
        },
      }
    );
  };

  if (isLoading || !monitor) {
    return (
      <div className="p-8 text-center animate-pulse text-muted-foreground font-mono">
        Loading monitor...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center gap-4">
        <Link href={`/monitors/${id}`}>
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Edit Monitor</h1>
          <p className="text-muted-foreground text-sm font-mono">{monitor.name}</p>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)}>
        <Card className="border-muted shadow-md">
          <CardHeader>
            <CardTitle>General Settings</CardTitle>
            <CardDescription>Update the monitor configuration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Monitor Name</Label>
                <Input
                  {...form.register("name")}
                  placeholder="Production API"
                  className="font-mono text-sm"
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Protocol Type</Label>
                <Controller
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger className="font-mono text-sm">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="https">HTTPS</SelectItem>
                        <SelectItem value="tcp">TCP</SelectItem>
                        <SelectItem value="icmp">ICMP (Ping)</SelectItem>
                        <SelectItem value="udp">UDP</SelectItem>
                        <SelectItem value="smtp">SMTP</SelectItem>
                        <SelectItem value="imap">IMAP</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div className="col-span-3 space-y-2">
                <Label>Target (URL or Hostname)</Label>
                <Input
                  {...form.register("target")}
                  placeholder={
                    watchType === "https"
                      ? "https://api.example.com"
                      : "api.example.com"
                  }
                  className="font-mono text-sm"
                />
                {form.formState.errors.target && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.target.message}
                  </p>
                )}
              </div>
              <div className="col-span-1 space-y-2">
                <Label>Port (Optional)</Label>
                <Input
                  {...form.register("port")}
                  placeholder="443"
                  className="font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Check Interval (seconds)</Label>
                <Input
                  type="number"
                  {...form.register("intervalSeconds")}
                  className="font-mono text-sm"
                />
                {form.formState.errors.intervalSeconds && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.intervalSeconds.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Timeout (ms)</Label>
                <Input
                  type="number"
                  {...form.register("timeoutMs")}
                  className="font-mono text-sm"
                />
                {form.formState.errors.timeoutMs && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.timeoutMs.message}
                  </p>
                )}
              </div>
            </div>

            {watchType === "https" && (
              <div className="pt-4 border-t space-y-4">
                <h4 className="font-medium">HTTPS Configuration</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Expected Status Code</Label>
                    <Input
                      type="number"
                      {...form.register("config.expectedStatusCode")}
                      placeholder="200"
                      className="font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Response Body Keyword Match</Label>
                    <Input
                      {...form.register("config.keyword")}
                      placeholder="e.g. 'ok' or 'healthy'"
                      className="font-mono text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between border rounded-md p-4 bg-muted/20">
                  <div className="space-y-0.5">
                    <Label>Follow Redirects</Label>
                    <p className="text-sm text-muted-foreground">
                      Follow HTTP 3xx redirects automatically
                    </p>
                  </div>
                  <Controller
                    control={form.control}
                    name="config.followRedirects"
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </div>
              </div>
            )}

            {(watchType === "smtp" || watchType === "imap") && (
              <div className="pt-4 border-t space-y-4">
                <h4 className="font-medium">{watchType.toUpperCase()} Configuration</h4>
                {watchType === "smtp" && (
                  <div className="space-y-2">
                    <Label>SMTP HELO Domain</Label>
                    <Input
                      {...form.register("config.smtpHelo")}
                      placeholder="monitor.example.com"
                      className="font-mono text-sm"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between border rounded-md p-4 bg-muted/20">
                  <div className="space-y-0.5">
                    <Label>Use TLS/SSL</Label>
                    <p className="text-sm text-muted-foreground">
                      Require secure connection
                    </p>
                  </div>
                  <Controller
                    control={form.control}
                    name="config.tlsEnabled"
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </div>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex justify-end gap-3 border-t bg-muted/10 p-6">
            <Link href={`/monitors/${id}`}>
              <Button variant="ghost" type="button">
                Cancel
              </Button>
            </Link>
            <Button
              type="submit"
              disabled={updateMonitor.isPending}
              className="shadow-[0_0_10px_rgba(59,130,246,0.3)]"
            >
              {updateMonitor.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}

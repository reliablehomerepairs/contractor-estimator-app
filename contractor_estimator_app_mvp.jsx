import React, { useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Camera, Mic, Plus, Trash2, FileText, FolderKanban, DollarSign, Save, Calculator } from "lucide-react";

const starterPriceBook = [
  { id: 1, service: "Drywall Repair", unit: "patch", price: 125 },
  { id: 2, service: "Interior Paint Touch-Up", unit: "wall", price: 95 },
  { id: 3, service: "Ceiling Fan Install", unit: "each", price: 185 },
  { id: 4, service: "Toilet Replace", unit: "each", price: 250 },
  { id: 5, service: "Faucet Replace", unit: "each", price: 165 },
  { id: 6, service: "Pressure Washing", unit: "sqft", price: 0.18 },
  { id: 7, service: "Trim Repair", unit: "lf", price: 12 },
  { id: 8, service: "Junk Removal", unit: "load", price: 175 },
];

const defaultNewLine = {
  service: "",
  qty: 1,
  unit: "each",
  unitPrice: 0,
  note: "",
};

function money(n) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(n || 0));
}

export default function ContractorEstimatorApp() {
  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    jobType: "",
  });
  const [voiceNotes, setVoiceNotes] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [priceBook, setPriceBook] = useState(starterPriceBook);
  const [estimateLines, setEstimateLines] = useState([
    { ...defaultNewLine, service: "Drywall Repair", qty: 1, unit: "patch", unitPrice: 125 },
  ]);
  const [photos, setPhotos] = useState([]);
  const [status, setStatus] = useState("Ready");
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  const subtotal = useMemo(
    () => estimateLines.reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.unitPrice || 0), 0),
    [estimateLines]
  );
  const tax = useMemo(() => subtotal * 0.0, [subtotal]);
  const total = subtotal + tax;

  const handleCustomerChange = (key, value) => {
    setCustomer((prev) => ({ ...prev, [key]: value }));
  };

  const addEstimateLine = () => {
    setEstimateLines((prev) => [...prev, { ...defaultNewLine }]);
  };

  const updateEstimateLine = (index, key, value) => {
    setEstimateLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, [key]: value } : line))
    );
  };

  const removeEstimateLine = (index) => {
    setEstimateLines((prev) => prev.filter((_, i) => i !== index));
  };

  const applyPriceBookItem = (index, serviceName) => {
    const item = priceBook.find((p) => p.service === serviceName);
    if (!item) return;
    updateEstimateLine(index, "service", item.service);
    updateEstimateLine(index, "unit", item.unit);
    updateEstimateLine(index, "unitPrice", item.price);
  };

  const addPriceBookItem = () => {
    setPriceBook((prev) => [
      ...prev,
      { id: Date.now(), service: "New Service", unit: "each", price: 0 },
    ]);
  };

  const updatePriceBookItem = (id, key, value) => {
    setPriceBook((prev) => prev.map((item) => (item.id === id ? { ...item, [key]: value } : item)));
  };

  const removePriceBookItem = (id) => {
    setPriceBook((prev) => prev.filter((item) => item.id !== id));
  };

  const onPhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    const next = files.map((file) => ({
      id: `${file.name}-${file.size}-${Date.now()}`,
      name: file.name,
      url: URL.createObjectURL(file),
    }));
    setPhotos((prev) => [...prev, ...next]);
    setStatus(`${files.length} photo(s) added`);
  };

  const startVoiceCapture = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatus("Speech input is not supported on this device/browser yet.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => setStatus("Listening...");
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + " ";
      }
      setVoiceNotes(transcript.trim());
    };
    recognition.onerror = () => setStatus("Voice capture had an issue. Try again.");
    recognition.onend = () => setStatus("Voice note captured");

    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopVoiceCapture = () => {
    recognitionRef.current?.stop?.();
    setStatus("Stopped listening");
  };

  const suggestedEstimate = useMemo(() => {
    const notes = `${voiceNotes} ${manualNotes}`.toLowerCase();
    const suggestions = [];
    if (notes.includes("drywall")) suggestions.push("Drywall Repair");
    if (notes.includes("paint")) suggestions.push("Interior Paint Touch-Up");
    if (notes.includes("fan")) suggestions.push("Ceiling Fan Install");
    if (notes.includes("toilet")) suggestions.push("Toilet Replace");
    if (notes.includes("faucet")) suggestions.push("Faucet Replace");
    if (notes.includes("pressure wash") || notes.includes("pressure washing")) suggestions.push("Pressure Washing");
    if (notes.includes("trim")) suggestions.push("Trim Repair");
    if (notes.includes("junk")) suggestions.push("Junk Removal");
    return [...new Set(suggestions)];
  }, [voiceNotes, manualNotes]);

  const loadSuggestionsIntoEstimate = () => {
    if (!suggestedEstimate.length) return;
    const mapped = suggestedEstimate.map((service) => {
      const item = priceBook.find((p) => p.service === service);
      return {
        service: item?.service || service,
        qty: 1,
        unit: item?.unit || "each",
        unitPrice: item?.price || 0,
        note: "Auto-added from job notes",
      };
    });
    setEstimateLines(mapped);
    setStatus("Suggested estimate items loaded");
  };

  const saveJob = () => {
    const payload = {
      customer,
      voiceNotes,
      manualNotes,
      photos: photos.map((p) => p.name),
      estimateLines,
      subtotal,
      total,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem("contractor-estimator-last-job", JSON.stringify(payload));
    setStatus("Job saved locally on this device");
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Field Estimate App</h1>
            <p className="text-sm text-slate-600">
              Talk, snap photos, build the estimate, and save the job before you leave the house.
            </p>
          </div>
          <div className="rounded-2xl bg-white px-4 py-2 text-sm shadow">Status: {status}</div>
        </div>

        <Tabs defaultValue="estimate" className="w-full">
          <TabsList className="grid w-full grid-cols-4 rounded-2xl">
            <TabsTrigger value="estimate">Estimate</TabsTrigger>
            <TabsTrigger value="notes">Notes & Photos</TabsTrigger>
            <TabsTrigger value="pricing">Price Book</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>

          <TabsContent value="estimate" className="mt-4">
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="rounded-3xl shadow-sm lg:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl"><FolderKanban className="h-5 w-5" /> Customer & Job</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label>Name</Label>
                    <Input value={customer.name} onChange={(e) => handleCustomerChange("name", e.target.value)} placeholder="Homeowner name" />
                  </div>
                  <div>
                    <Label>Phone</Label>
                    <Input value={customer.phone} onChange={(e) => handleCustomerChange("phone", e.target.value)} placeholder="Phone number" />
                  </div>
                  <div>
                    <Label>Email</Label>
                    <Input value={customer.email} onChange={(e) => handleCustomerChange("email", e.target.value)} placeholder="Email" />
                  </div>
                  <div>
                    <Label>Address</Label>
                    <Input value={customer.address} onChange={(e) => handleCustomerChange("address", e.target.value)} placeholder="Job address" />
                  </div>
                  <div>
                    <Label>Job Type</Label>
                    <Input value={customer.jobType} onChange={(e) => handleCustomerChange("jobType", e.target.value)} placeholder="Bathroom, drywall, plumbing, etc." />
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-3xl shadow-sm lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl"><Calculator className="h-5 w-5" /> Estimate Builder</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {estimateLines.map((line, index) => (
                    <div key={index} className="grid gap-3 rounded-2xl border bg-white p-3 md:grid-cols-12">
                      <div className="md:col-span-3">
                        <Label>Service</Label>
                        <Select onValueChange={(value) => applyPriceBookItem(index, value)}>
                          <SelectTrigger>
                            <SelectValue placeholder={line.service || "Pick service"} />
                          </SelectTrigger>
                          <SelectContent>
                            {priceBook.map((item) => (
                              <SelectItem key={item.id} value={item.service}>{item.service}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="md:col-span-2">
                        <Label>Qty</Label>
                        <Input type="number" value={line.qty} onChange={(e) => updateEstimateLine(index, "qty", e.target.value)} />
                      </div>
                      <div className="md:col-span-2">
                        <Label>Unit</Label>
                        <Input value={line.unit} onChange={(e) => updateEstimateLine(index, "unit", e.target.value)} />
                      </div>
                      <div className="md:col-span-2">
                        <Label>Unit Price</Label>
                        <Input type="number" value={line.unitPrice} onChange={(e) => updateEstimateLine(index, "unitPrice", e.target.value)} />
                      </div>
                      <div className="md:col-span-2">
                        <Label>Line Total</Label>
                        <div className="rounded-xl border bg-slate-50 px-3 py-2 text-sm">
                          {money(Number(line.qty || 0) * Number(line.unitPrice || 0))}
                        </div>
                      </div>
                      <div className="md:col-span-1 flex items-end">
                        <Button variant="outline" className="w-full" onClick={() => removeEstimateLine(index)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="md:col-span-12">
                        <Label>Note</Label>
                        <Input value={line.note} onChange={(e) => updateEstimateLine(index, "note", e.target.value)} placeholder="Optional line note" />
                      </div>
                    </div>
                  ))}

                  <div className="flex flex-wrap gap-3">
                    <Button onClick={addEstimateLine} className="rounded-2xl"><Plus className="mr-2 h-4 w-4" />Add Line</Button>
                    <Button variant="outline" onClick={saveJob} className="rounded-2xl"><Save className="mr-2 h-4 w-4" />Save Job</Button>
                  </div>

                  <div className="grid gap-3 rounded-2xl bg-slate-100 p-4 md:grid-cols-3">
                    <div>
                      <p className="text-sm text-slate-500">Subtotal</p>
                      <p className="text-xl font-semibold">{money(subtotal)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Tax</p>
                      <p className="text-xl font-semibold">{money(tax)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Total</p>
                      <p className="text-2xl font-bold">{money(total)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="notes" className="mt-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="rounded-3xl shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl"><Mic className="h-5 w-5" /> Voice & Job Notes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={startVoiceCapture} className="rounded-2xl"><Mic className="mr-2 h-4 w-4" />Start Talking</Button>
                    <Button variant="outline" onClick={stopVoiceCapture} className="rounded-2xl">Stop</Button>
                  </div>
                  <div>
                    <Label>Voice Transcript</Label>
                    <Textarea value={voiceNotes} onChange={(e) => setVoiceNotes(e.target.value)} rows={5} placeholder="Your spoken walkthrough appears here" />
                  </div>
                  <div>
                    <Label>Manual Notes</Label>
                    <Textarea value={manualNotes} onChange={(e) => setManualNotes(e.target.value)} rows={6} placeholder="Add measurements, materials, access notes, exclusions, and scope" />
                  </div>
                  <div className="rounded-2xl border bg-slate-50 p-4">
                    <p className="text-sm font-medium">Suggested items from your notes</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {suggestedEstimate.length ? suggestedEstimate.map((item) => (
                        <span key={item} className="rounded-full bg-white px-3 py-1 text-sm shadow-sm">{item}</span>
                      )) : <span className="text-sm text-slate-500">No suggestions yet. Try mentioning a service in your notes.</span>}
                    </div>
                    <Button className="mt-3 rounded-2xl" onClick={loadSuggestionsIntoEstimate}>Load Suggestions</Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-3xl shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl"><Camera className="h-5 w-5" /> Photos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <input ref={fileInputRef} type="file" accept="image/*" multiple capture="environment" className="hidden" onChange={onPhotoUpload} />
                  <div className="flex gap-3">
                    <Button onClick={() => fileInputRef.current?.click()} className="rounded-2xl"><Camera className="mr-2 h-4 w-4" />Take / Add Photos</Button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    {photos.length ? photos.map((photo) => (
                      <div key={photo.id} className="overflow-hidden rounded-2xl border bg-white">
                        <img src={photo.url} alt={photo.name} className="h-32 w-full object-cover" />
                        <div className="p-2 text-xs text-slate-600">{photo.name}</div>
                      </div>
                    )) : <div className="col-span-full rounded-2xl border border-dashed p-8 text-center text-sm text-slate-500">No photos added yet</div>}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="pricing" className="mt-4">
            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl"><DollarSign className="h-5 w-5" /> Price Book</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {priceBook.map((item) => (
                  <div key={item.id} className="grid gap-3 rounded-2xl border p-3 md:grid-cols-12">
                    <div className="md:col-span-5">
                      <Label>Service</Label>
                      <Input value={item.service} onChange={(e) => updatePriceBookItem(item.id, "service", e.target.value)} />
                    </div>
                    <div className="md:col-span-3">
                      <Label>Unit</Label>
                      <Input value={item.unit} onChange={(e) => updatePriceBookItem(item.id, "unit", e.target.value)} />
                    </div>
                    <div className="md:col-span-3">
                      <Label>Price</Label>
                      <Input type="number" value={item.price} onChange={(e) => updatePriceBookItem(item.id, "price", e.target.value)} />
                    </div>
                    <div className="md:col-span-1 flex items-end">
                      <Button variant="outline" className="w-full" onClick={() => removePriceBookItem(item.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                <Button onClick={addPriceBookItem} className="rounded-2xl"><Plus className="mr-2 h-4 w-4" />Add Price Item</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="preview" className="mt-4">
            <Card className="rounded-3xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl"><FileText className="h-5 w-5" /> Estimate Preview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-sm text-slate-500">Customer</p>
                    <p className="font-semibold">{customer.name || "Homeowner Name"}</p>
                    <p>{customer.address || "Job Address"}</p>
                    <p>{customer.phone || "Phone"}</p>
                    <p>{customer.email || "Email"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Job Type</p>
                    <p className="font-semibold">{customer.jobType || "General Repair"}</p>
                    <p className="mt-2 text-sm text-slate-600">Prepared from field notes and photo documentation.</p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-100 text-left">
                      <tr>
                        <th className="p-3">Service</th>
                        <th className="p-3">Qty</th>
                        <th className="p-3">Unit</th>
                        <th className="p-3">Unit Price</th>
                        <th className="p-3">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estimateLines.map((line, idx) => (
                        <tr key={idx} className="border-t">
                          <td className="p-3">
                            <div className="font-medium">{line.service || "Custom Service"}</div>
                            <div className="text-xs text-slate-500">{line.note}</div>
                          </td>
                          <td className="p-3">{line.qty}</td>
                          <td className="p-3">{line.unit}</td>
                          <td className="p-3">{money(line.unitPrice)}</td>
                          <td className="p-3">{money(Number(line.qty || 0) * Number(line.unitPrice || 0))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="ml-auto max-w-sm space-y-2 rounded-2xl bg-slate-100 p-4">
                  <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
                  <div className="flex justify-between"><span>Tax</span><span>{money(tax)}</span></div>
                  <div className="flex justify-between text-lg font-bold"><span>Total</span><span>{money(total)}</span></div>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Field Notes</p>
                  <p className="rounded-2xl border bg-white p-4 text-sm text-slate-700 whitespace-pre-wrap">{voiceNotes || manualNotes ? `${voiceNotes}\n\n${manualNotes}` : "No notes yet"}</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

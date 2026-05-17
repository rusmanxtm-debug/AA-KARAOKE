"use client";

import { Plus, Search, Eye, Check, X, Package, Truck, Clock, FileText, Printer, Users, Send, CreditCard, Edit, Trash2 } from "lucide-react";
import { useState, useTransition, useEffect, useRef } from "react";
import Modal from "@/components/ui/Modal";
import { createPurchaseOrder, updatePOStatus, createSupplier, recordPOPayment, deletePurchaseOrder, updatePurchaseOrder, receivePurchaseOrder, createInvoiceFromPO } from "@/app/actions/purchasing";
import { useRouter } from "next/navigation";
import { useReactToPrint } from 'react-to-print';

// In PurchasingClient component definition
export default function PurchasingClient({ initialOrders, suppliers, products = [] }: { initialOrders: any[], suppliers: any[], products?: any[] }) {
    const [orders, setOrders] = useState(initialOrders);
    const [activeTab, setActiveTab] = useState<'PO' | 'RECEIPT' | 'INVOICE'>('PO');
    const [isPending, startTransition] = useTransition();
    const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);
    const [isDetailOpen, setIsDetailOpen] = useState(false);

    // Payment Modal State
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [payingOrder, setPayingOrder] = useState<any>(null);
    const [paymentAmount, setPaymentAmount] = useState<number>(0);
    const [paymentMethod, setPaymentMethod] = useState("TRANSFER");
    const [paymentNotes, setPaymentNotes] = useState("");
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);

    // Supplier Modal State
    const [isSupplierOpen, setIsSupplierOpen] = useState(false);
    const [newSupplierName, setNewSupplierName] = useState("");
    const [newSupplierContact, setNewSupplierContact] = useState("");
    const [newSupplierCategory, setNewSupplierCategory] = useState("");

    // Receipt Modal State
    const [isReceiveOpen, setIsReceiveOpen] = useState(false);
    const [receivingOrder, setReceivingOrder] = useState<any>(null);
    const [deliveryNote, setDeliveryNote] = useState("");
    const [receivedDate, setReceivedDate] = useState(new Date().toISOString().split('T')[0]);
    const [receiveItems, setReceiveItems] = useState<{ id: string; name: string; orderedQty: number; actualQty: number; price: number; productId?: number }[]>([]);

    // Invoice Modal State
    const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
    const [invoiceCreationMode, setInvoiceCreationMode] = useState<'DIRECT' | 'FROM_RAW_PO' | 'FROM_RECEIVED_PO'>('FROM_RECEIVED_PO');
    const [selectedSourcePoId, setSelectedSourcePoId] = useState("");
    const [invoiceNumber, setInvoiceNumber] = useState("");
    const [invoiceNotes, setInvoiceNotes] = useState("");
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);

    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const router = useRouter();

    // Stats Calculations
    const totalOrderCount = orders.length;
    const totalUnpaidAmount = orders.reduce((sum, o) => sum + (o.totalAmount - (o.totalPaid || 0)), 0);

    // Form State
    const [supplierId, setSupplierId] = useState("");
    const [expectedDate, setExpectedDate] = useState("");
    const [poNotes, setPoNotes] = useState("");
    const [poType, setPoType] = useState("PO");
    const [newDeliveryNote, setNewDeliveryNote] = useState("");
    const [poItems, setPoItems] = useState([
        { productId: "", name: "", qty: 1, price: 0, unit: "pcs" }
    ]);
    const [formTotal, setFormTotal] = useState(0);

    // Edit Modal State
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingOrder, setEditingOrder] = useState<any>(null);
    const [editSupplierId, setEditSupplierId] = useState("");
    const [editExpectedDate, setEditExpectedDate] = useState("");
    const [editNotes, setEditNotes] = useState("");
    const [editDeliveryNote, setEditDeliveryNote] = useState("");
    const [editItems, setEditItems] = useState<any[]>([]);
    const [editTotal, setEditTotal] = useState(0);

    useEffect(() => {
        const total = editItems.reduce((acc, item) => acc + (Number(item.qty) * Number(item.price)), 0);
        setEditTotal(total);
    }, [editItems]);

    const openEditModal = (order: any) => {
        setEditingOrder(order);
        setEditSupplierId(order.supplierId?.toString() || "");
        setEditExpectedDate(order.deliveryDate ? new Date(order.deliveryDate).toISOString().split('T')[0] : "");
        setEditNotes(order.notes || "");
        setEditDeliveryNote(order.deliveryNote || "");
        setEditItems(order.items?.map((i: any) => ({
            productId: i.productId?.toString() || "",
            name: i.itemName,
            qty: i.quantity,
            price: i.price,
            unit: "pcs"
        })) || []);
        setIsEditOpen(true);
    };

    const handleEditItemRow = (index: number, field: string, value: any) => {
        const updated = [...editItems];
        if (field === 'productId' && value) {
            const product = products.find((p: any) => p.id === Number(value));
            if (product) {
                updated[index] = {
                    ...updated[index],
                    productId: value,
                    name: product.name,
                    price: product.cost || 0,
                    unit: product.unit || "pcs"
                };
            } else {
                updated[index] = { ...updated[index], [field]: value };
            }
        } else {
            updated[index] = { ...updated[index], [field]: value };
        }
        setEditItems(updated);
    };

    const addEditItemRow = () => {
        setEditItems([...editItems, { productId: "", name: "", qty: 1, price: 0, unit: "pcs" }]);
    };

    const removeEditItemRow = (index: number) => {
        setEditItems(editItems.filter((_, i) => i !== index));
    };

    const handleUpdatePO = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingOrder) return;
        const validItems = editItems.filter(i => i.name && i.qty > 0);
        if (validItems.length === 0 || !editSupplierId) return;

        startTransition(async () => {
            await updatePurchaseOrder(editingOrder.id, {
                supplierId: Number(editSupplierId),
                expectedDate: editExpectedDate ? new Date(editExpectedDate) : undefined,
                notes: editNotes,
                deliveryNote: editDeliveryNote,
                items: validItems.map(i => ({
                    name: i.name,
                    qty: Number(i.qty),
                    price: Number(i.price),
                    productId: i.productId ? Number(i.productId) : undefined
                }))
            });
            setIsEditOpen(false);
            setEditingOrder(null);
            router.refresh();
        });
    };

    const handleDeletePO = async (id: string) => {
        if (!confirm("Are you sure you want to delete this order/invoice? If delivered, stock increments will be reversed.")) return;
        startTransition(async () => {
            await deletePurchaseOrder(id);
            router.refresh();
        });
    };

    const printRef = useRef<HTMLDivElement>(null);

    const handlePrint = () => {
        const printContent = document.getElementById('printable-po');
        if (printContent) {
            const originalContents = document.body.innerHTML;
            document.body.innerHTML = printContent.innerHTML;
            window.print();
            document.body.innerHTML = originalContents;
            window.location.reload(); // Reload to restore state/events is the safest quick way without a library
        }
    };

    const handleCreateSupplier = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            await createSupplier({ name: newSupplierName, contact: newSupplierContact, category: newSupplierCategory });
            setNewSupplierName("");
            setNewSupplierContact("");
            setNewSupplierCategory("");
            router.refresh();
        });
    };

    const addItemRow = () => {
        setPoItems([...poItems, { productId: "", name: "", qty: 1, price: 0, unit: "pcs" }]);
    };

    const removeItemRow = (index: number) => {
        setPoItems(poItems.filter((_, i) => i !== index));
    };


    const updateItemRow = (index: number, field: string, value: any) => {
        const updated = [...poItems];

        // If selecting a product, auto-fill name and price
        if (field === 'productId' && value) {
            const product = products.find((p: any) => p.id === Number(value));
            if (product) {
                updated[index] = {
                    ...updated[index],
                    productId: value,
                    name: product.name,
                    price: product.cost || 0,
                    unit: product.unit || "pcs"
                };
            } else {
                updated[index] = { ...updated[index], [field]: value };
            }
        } else {
            updated[index] = { ...updated[index], [field]: value };
        }

        setPoItems(updated);
    };




    const handleMarkOrdered = async (id: string) => {
        if (!confirm("Mark this PO as sent to supplier?")) return;
        startTransition(async () => {
            await updatePOStatus(id, "ORDERED");
            router.refresh();
        });
    }

    const handleCreatePO = async (e: React.FormEvent) => {
        e.preventDefault();
        const validItems = poItems.filter(i => i.name && i.qty > 0);
        if (validItems.length === 0 || !supplierId) return;

        startTransition(async () => {
            await createPurchaseOrder({
                supplierId: Number(supplierId),
                expectedDate: expectedDate ? new Date(expectedDate) : undefined,
                notes: poNotes,
                type: poType,
                deliveryNote: newDeliveryNote,
                items: validItems.map(i => ({
                    name: i.name,
                    qty: Number(i.qty),
                    price: Number(i.price),
                    productId: i.productId ? Number(i.productId) : undefined
                }))
            });
            setIsNewOrderOpen(false);
            setSupplierId("");
            setPoType("PO");
            setNewDeliveryNote("");
            setPoItems([{ productId: "", name: "", qty: 1, price: 0, unit: "pcs" }]);
            router.refresh();
        });
    };

    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!payingOrder || paymentAmount <= 0) return;

        startTransition(async () => {
            const result = await recordPOPayment({
                poId: payingOrder.id,
                amount: paymentAmount,
                method: paymentMethod,
                notes: paymentNotes,
                date: new Date(paymentDate)
            });

            if (result.success) {
                setIsPaymentOpen(false);
                setPayingOrder(null);
                setPaymentAmount(0);
                setPaymentNotes("");
                router.refresh();
            }
        });
    }

    const handleReceivePO = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!receivingOrder || !deliveryNote) return;

        startTransition(async () => {
            await receivePurchaseOrder({
                poId: receivingOrder.id,
                deliveryNote,
                receivedDate: receivedDate ? new Date(receivedDate) : new Date(),
                items: receiveItems.map(i => ({
                    id: i.id,
                    productId: i.productId,
                    actualQty: Number(i.actualQty)
                }))
            });
            setIsReceiveOpen(false);
            setReceivingOrder(null);
            setDeliveryNote("");
            router.refresh();
        });
    }

    const openReceiveModal = (order: any) => {
        setReceivingOrder(order);
        setDeliveryNote("");
        setReceivedDate(new Date().toISOString().split('T')[0]);
        if (order && order.items) {
            setReceiveItems(order.items.map((it: any) => ({
                id: it.id,
                name: it.itemName,
                orderedQty: it.quantity,
                actualQty: it.quantity,
                price: it.price,
                productId: it.productId
            })));
        } else {
            setReceiveItems([]);
        }
        setIsReceiveOpen(true);
    };

    const handleReceiveItemQtyChange = (id: string, qty: number) => {
        setReceiveItems(prev => prev.map(item => item.id === id ? { ...item, actualQty: qty } : item));
    };

    const handleCreateInvoiceSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (invoiceCreationMode === 'DIRECT') {
            setIsInvoiceModalOpen(false);
            setPoType("DIRECT_INVOICE");
            setIsNewOrderOpen(true);
            return;
        }

        if (!selectedSourcePoId || !invoiceNumber) return;

        startTransition(async () => {
            await createInvoiceFromPO({
                poId: selectedSourcePoId,
                invoiceNumber,
                invoiceDate: new Date(invoiceDate),
                notes: invoiceNotes
            });
            setIsInvoiceModalOpen(false);
            setSelectedSourcePoId("");
            setInvoiceNumber("");
            setInvoiceNotes("");
            router.refresh();
        });
    };

    // Helper to calculate total
    useEffect(() => {
        const total = poItems.reduce((acc, item) => acc + (Number(item.qty) * Number(item.price)), 0);
        setFormTotal(total);
    }, [poItems]);

    // Update local orders when initialOrders changes (e.g. after refresh)
    useEffect(() => {
        setOrders(initialOrders);
    }, [initialOrders]);

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'PENDING': return 'bg-yellow-500/10 text-yellow-500';
            case 'ORDERED': return 'bg-blue-500/10 text-blue-500';
            case 'PARTIAL_RECEIVED': return 'bg-teal-500/10 text-teal-400';
            case 'RECEIVED': return 'bg-cyan-500/10 text-cyan-400';
            case 'DELIVERED': return 'bg-green-500/10 text-green-500';
            case 'PAID': return 'bg-emerald-500/10 text-emerald-500';
            case 'PARTIAL': return 'bg-orange-500/10 text-orange-400';
            case 'UNPAID': return 'bg-red-500/10 text-red-500';
            default: return 'bg-gray-500/10 text-gray-500';
        }
    };

    const filteredOrders = orders.filter(order => {
        if (activeTab === 'PO') {
            return order.status === 'PENDING' || order.status === 'ORDERED';
        }
        if (activeTab === 'RECEIPT') {
            return order.status === 'ORDERED' || order.status === 'PARTIAL_RECEIVED' || order.status === 'RECEIVED' || order.status === 'DELIVERED';
        }
        if (activeTab === 'INVOICE') {
            return order.status === 'RECEIVED' || order.status === 'PARTIAL_RECEIVED' || order.status === 'DELIVERED';
        }
        return true;
    });

    return (
        <div className="p-8">
            <header className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold font-mono text-white">Purchasing & Ops</h1>
                    <p className="text-gray-400 text-sm">Manage inventory resupply and suppliers</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setIsSupplierOpen(true)}
                        className="px-4 py-2 bg-[#1a1a20] hover:bg-[#25252b] text-white rounded-xl font-bold flex items-center gap-2 transition-colors border border-white/10 text-xs"
                    >
                        <Users size={16} /> Suppliers
                    </button>

                    {activeTab === 'PO' && (
                        <button
                            onClick={() => {
                                setPoType("PO");
                                setIsNewOrderOpen(true);
                            }}
                            className="px-4 py-2 bg-violet-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-violet-700 transition-colors shadow-lg shadow-violet-600/20 text-xs"
                        >
                            <Plus size={16} /> Create PO
                        </button>
                    )}

                    {activeTab === 'RECEIPT' && (
                        <button
                            onClick={() => {
                                setReceivingOrder(null);
                                setDeliveryNote("");
                                setReceivedDate(new Date().toISOString().split('T')[0]);
                                setReceiveItems([]);
                                setIsReceiveOpen(true);
                            }}
                            className="px-4 py-2 bg-green-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-green-700 transition-colors shadow-lg shadow-green-600/20 text-xs"
                        >
                            <Truck size={16} /> Buat Penerimaan
                        </button>
                    )}

                    {activeTab === 'INVOICE' && (
                        <button
                            onClick={() => {
                                setInvoiceCreationMode('FROM_RECEIVED_PO');
                                setSelectedSourcePoId("");
                                setInvoiceNumber("");
                                setIsInvoiceModalOpen(true);
                            }}
                            className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-600/20 text-xs"
                        >
                            <CreditCard size={16} /> Buat Invoice
                        </button>
                    )}
                </div>
            </header>

            <div className="flex gap-8">
                {/* Stats Cards */}
                <div className="w-1/4 space-y-4">
                    <div className="bg-[#1a1a20] border border-white/5 rounded-xl p-6">
                        <div className="flex items-center gap-2 text-gray-400 mb-2 font-bold text-sm">
                            <Package size={16} /> Total POs
                        </div>
                        <div className="text-3xl font-bold font-mono text-white">{totalOrderCount}</div>
                    </div>
                    <div className="bg-[#1a1a20] border border-red-500/20 rounded-xl p-6 shadow-lg shadow-red-500/5">
                        <div className="flex items-center gap-2 text-red-400 mb-2 font-bold text-sm">
                            <CreditCard size={16} /> Total Utang
                        </div>
                        <div className="text-2xl font-bold font-mono text-white">Rp {totalUnpaidAmount.toLocaleString('id-ID')}</div>
                        <p className="text-[10px] text-gray-500 uppercase font-bold mt-2">Tagihan Belum Lunas</p>
                    </div>
                </div>

                {/* Orders List */}
                <div className="flex-1 space-y-4">
                    {/* Independent Views Navigation */}
                    <div className="flex gap-2 bg-[#111116] p-1.5 rounded-xl border border-white/5 w-fit">
                        <button
                            onClick={() => setActiveTab('PO')}
                            className={`px-4 py-2 rounded-lg font-bold text-xs transition-all flex items-center gap-2 ${activeTab === 'PO' ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/20' : 'text-gray-400 hover:text-white'}`}
                        >
                            <FileText size={14} /> Purchase Orders (PO)
                        </button>
                        <button
                            onClick={() => setActiveTab('RECEIPT')}
                            className={`px-4 py-2 rounded-lg font-bold text-xs transition-all flex items-center gap-2 ${activeTab === 'RECEIPT' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-gray-400 hover:text-white'}`}
                        >
                            <Truck size={14} /> Penerimaan Barang
                        </button>
                        <button
                            onClick={() => setActiveTab('INVOICE')}
                            className={`px-4 py-2 rounded-lg font-bold text-xs transition-all flex items-center gap-2 ${activeTab === 'INVOICE' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-gray-400 hover:text-white'}`}
                        >
                            <CreditCard size={14} /> Invoices & Tagihan
                        </button>
                    </div>

                    {/* Helpful Context banner per view */}
                    <div className="text-xs text-gray-500 italic px-1">
                        {activeTab === 'PO' && "Menampilkan pesanan logistik (Status PENDING / ORDERED). Gunakan tab ini untuk menyusun dan mengirimkan dokumen pesanan ke pemasok."}
                        {activeTab === 'RECEIPT' && "Menampilkan pesanan yang siap diterima fisik barangnya. Klik tombol ikon Truk untuk memvalidasi penerimaan dan menambah stok gudang."}
                        {activeTab === 'INVOICE' && "Menampilkan faktur/tagihan resmi. Pantau sisa utang dan lakukan pelunasan pembayaran pada dokumen yang telah selesai diterima."}
                    </div>

                    <div className="bg-[#1a1a20] border border-white/5 rounded-xl overflow-hidden">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-white/5 text-left border-b border-white/5">
                                    <th className="p-4 font-bold text-gray-400">ID</th>
                                    <th className="p-4 font-bold text-gray-400">Supplier</th>
                                    <th className="p-4 font-bold text-gray-400">Date/Status</th>
                                    <th className="p-4 font-bold text-gray-400">Amount & Payment</th>
                                    <th className="p-4 font-bold text-gray-400">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredOrders.map(order => (
                                    <tr key={order.id} className="border-b border-white/5 last:border-0 hover:bg-white/5 text-gray-300">
                                        <td className="p-4 font-mono text-white">
                                            <div>{order.id?.slice(-6) || '???'}</div>
                                            {order.deliveryNote && (
                                                <div className="text-[10px] text-violet-400 font-bold truncate max-w-[120px]" title={`Ref: ${order.deliveryNote}`}>
                                                    Ref: {order.deliveryNote}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4 font-medium text-white">{order.supplier?.name || 'Unknown Supplier'}</td>
                                        <td className="p-4">
                                            <div className="text-gray-500 text-xs mb-1">{order.date ? new Date(order.date).toLocaleDateString('id-ID') : '-'}</div>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${getStatusColor(order.status).replace('text-', 'border-').replace('/10', '/30')} ${getStatusColor(order.status)}`}>
                                                {order.status}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="font-mono text-white font-bold text-base mb-1">Rp {order.totalAmount?.toLocaleString('id-ID') || '0'}</div>
                                            <div className="flex items-center gap-2">
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${getStatusColor(order.paymentStatus || 'UNPAID').replace('text-', 'border-').replace('/10', '/30')} ${getStatusColor(order.paymentStatus || 'UNPAID')}`}>
                                                    {order.paymentStatus || 'UNPAID'}
                                                </span>
                                                {order.totalPaid > 0 && order.totalPaid < order.totalAmount && (
                                                    <span className="text-[10px] text-gray-500 font-mono">Dibayar: Rp {order.totalPaid?.toLocaleString('id-ID')}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex gap-2">
                                                <button onClick={() => { setSelectedOrder(order); setIsDetailOpen(true); }} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors" title="View Details">
                                                    <Eye size={16} />
                                                </button>

                                                {!order.isPaid && (
                                                    <button
                                                        onClick={() => {
                                                            setPayingOrder(order);
                                                            setPaymentAmount(order.totalAmount - (order.totalPaid || 0));
                                                            setIsPaymentOpen(true);
                                                        }}
                                                        className="p-2 bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 border border-violet-600/20 rounded-lg transition-all"
                                                        title="Record Payment"
                                                    >
                                                        <CreditCard size={16} />
                                                    </button>
                                                )}

                                                {order.status === 'PENDING' && (
                                                    <button
                                                        onClick={() => handleMarkOrdered(order.id)}
                                                        className="p-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 border border-blue-500/20 rounded-lg transition-all"
                                                        title="Mark as Ordered / Sent"
                                                    >
                                                        <Send size={16} />
                                                    </button>
                                                )}

                                                {(order.status === 'PENDING' || order.status === 'ORDERED' || order.status === 'PARTIAL_RECEIVED') && (
                                                    <button
                                                        onClick={() => openReceiveModal(order)}
                                                        className="p-2 bg-green-500/10 hover:bg-green-500/20 text-green-500 border border-green-500/20 rounded-lg transition-all"
                                                        title="Terima Barang (Update Stok)"
                                                    >
                                                        <Truck size={16} />
                                                    </button>
                                                )}

                                                {(order.status === 'RECEIVED' || order.status === 'PARTIAL_RECEIVED') && (
                                                    <button
                                                        onClick={() => {
                                                            setInvoiceCreationMode('FROM_RECEIVED_PO');
                                                            setSelectedSourcePoId(order.id);
                                                            setInvoiceNumber("");
                                                            setIsInvoiceModalOpen(true);
                                                        }}
                                                        className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-lg transition-all"
                                                        title="Terbitkan Invoice Resmi"
                                                    >
                                                        <CreditCard size={16} />
                                                    </button>
                                                )}

                                                <button
                                                    onClick={() => openEditModal(order)}
                                                    className="p-2 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-500 border border-yellow-500/20 rounded-lg transition-all"
                                                    title="Edit Order/Invoice"
                                                >
                                                    <Edit size={16} />
                                                </button>

                                                <button
                                                    onClick={() => handleDeletePO(order.id)}
                                                    className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-lg transition-all"
                                                    title="Delete Order/Invoice"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredOrders.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="p-8 text-center text-gray-500 italic">
                                            {activeTab === 'PO' ? "Tidak ada Purchase Order (PO) aktif." : activeTab === 'RECEIPT' ? "Tidak ada pesanan menunggu penerimaan barang." : "Tidak ada faktur/invoice tercatat."}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* New PO Modal */}
            <Modal isOpen={isNewOrderOpen} onClose={() => setIsNewOrderOpen(false)} title={poType === "DIRECT_INVOICE" ? "Pembuatan Direct Invoice" : "Create Purchase Order"}>
                <form onSubmit={handleCreatePO} className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Transaction Type</label>
                            <select
                                value={poType}
                                onChange={e => setPoType(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors font-bold"
                            >
                                <option value="PO">Alur Normal (PO)</option>
                                <option value="DIRECT_INVOICE">Langsung Terima & Invoice</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Supplier</label>
                            <select
                                value={supplierId}
                                onChange={e => setSupplierId(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors"
                                required
                            >
                                <option value="">Select Supplier</option>
                                {suppliers.map(s => (
                                    <option key={s.id} value={s.id}>{s.name} ({s.category})</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {poType === "DIRECT_INVOICE" && (
                        <div className="space-y-2 bg-violet-950/20 border border-violet-500/20 p-4 rounded-xl">
                            <label className="text-xs font-bold text-violet-400 uppercase tracking-wider block">Nomor Surat Jalan / Invoice</label>
                            <input
                                type="text"
                                placeholder="Masukkan nomor faktur/referensi..."
                                value={newDeliveryNote}
                                onChange={e => setNewDeliveryNote(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-sm"
                                required
                            />
                            <p className="text-[10px] text-violet-300/60 mt-1">Stok barang di bawah akan langsung bertambah saat dokumen ini dibuat.</p>
                        </div>
                    )}

                    <div className="space-y-4">
                        <div className="flex justify-between items-center">
                            <label className="text-sm font-bold text-gray-400">Items</label>
                        </div>
                        <div className="bg-[#111116] border border-white/10 p-4 rounded-xl space-y-3 max-h-60 overflow-y-auto custom-scrollbar">
                            {poItems.map((item, idx) => (
                                <div key={idx} className="flex gap-2 items-start">
                                    <div className="flex-1 space-y-1">
                                        <select
                                            value={item.productId || ""}
                                            onChange={e => updateItemRow(idx, 'productId', e.target.value)}
                                            className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500"
                                        >
                                            <option value="">Select Product (Inventory)</option>
                                            {products.map(p => (
                                                <option key={p.id} value={p.id}>{p.name} (Stock: {p.stock})</option>
                                            ))}
                                        </select>
                                        <input
                                            type="text"
                                            placeholder="Item name (Custom)"
                                            value={item.name}
                                            onChange={e => updateItemRow(idx, 'name', e.target.value)}
                                            className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500"
                                            required
                                        />
                                    </div>
                                    <input
                                        type="number"
                                        placeholder="Qty"
                                        value={item.qty}
                                        onChange={e => updateItemRow(idx, 'qty', e.target.value)}
                                        className="w-20 bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm h-10 text-white focus:outline-none focus:border-violet-500"
                                        min="1"
                                    />
                                    <input
                                        type="number"
                                        placeholder="Price"
                                        value={item.price}
                                        onChange={e => updateItemRow(idx, 'price', e.target.value)}
                                        className="w-28 bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm h-10 text-white focus:outline-none focus:border-violet-500"
                                        min="0"
                                    />
                                    {poItems.length > 1 && (
                                        <button type="button" onClick={() => removeItemRow(idx)} className="text-red-400 hover:text-red-300 p-2 mt-1">
                                            <X size={16} />
                                        </button>
                                    )}
                                </div>
                            ))}
                            <button type="button" onClick={addItemRow} className="text-sm text-violet-400 hover:text-violet-300 font-bold flex items-center gap-1 transition-colors">
                                <Plus size={14} /> Add Another Item
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Expected Delivery</label>
                            <input
                                type="date"
                                value={expectedDate}
                                onChange={e => setExpectedDate(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors [color-scheme:dark]"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Total Amount (Rp)</label>
                            <input
                                type="text"
                                value={formTotal.toLocaleString('id-ID')}
                                disabled
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white font-mono opacity-60 cursor-not-allowed"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Notes</label>
                        <textarea
                            value={poNotes}
                            onChange={e => setPoNotes(e.target.value)}
                            placeholder="Additional notes..."
                            className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 h-20 resize-none transition-colors"
                        />
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsNewOrderOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all text-xs">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-violet-600/20 text-xs">
                            {isPending ? "Memproses..." : poType === "DIRECT_INVOICE" ? "Buat Direct Invoice" : "Create PO"}
                        </button>
                    </div>
                </form >
            </Modal >

            {/* Receive Goods Modal */}
            <Modal isOpen={isReceiveOpen} onClose={() => setIsReceiveOpen(false)} title="Buat Penerimaan Barang">
                <form onSubmit={handleReceivePO} className="space-y-6">
                    {!receivingOrder ? (
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400">Pilih Dokumen Purchase Order</label>
                            <select
                                value={receivingOrder?.id || ""}
                                onChange={e => {
                                    const ord = orders.find(o => o.id === e.target.value);
                                    if (ord) openReceiveModal(ord);
                                }}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-xs"
                                required
                            >
                                <option value="">-- Pilih Pesanan Menunggu Penerimaan --</option>
                                {orders
                                    .filter(o => o.status === 'PENDING' || o.status === 'ORDERED' || o.status === 'PARTIAL_RECEIVED')
                                    .map(o => (
                                        <option key={o.id} value={o.id}>
                                            PO: {o.id.slice(-6)} • {o.supplier?.name} (Rp {o.totalAmount.toLocaleString('id-ID')}) [{o.status}]
                                        </option>
                                    ))
                                }
                            </select>
                            <p className="text-[10px] text-gray-500">Pilih PO untuk mencatat penerimaan fisik di gudang dan mengupdate stok inventaris.</p>
                        </div>
                    ) : (
                        <>
                            <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl text-yellow-500 text-xs flex justify-between items-center">
                                <div>
                                    <p>Menerima pesanan <strong>{receivingOrder.id.slice(-6)}</strong> dari <strong>{receivingOrder.supplier?.name}</strong>.</p>
                                    <p className="text-[10px] text-gray-500 mt-0.5">Mengupdate stok persediaan sesuai kuantitas aktual di bawah.</p>
                                </div>
                                <button type="button" onClick={() => setReceivingOrder(null)} className="text-[10px] text-yellow-400 underline hover:text-yellow-300">Ganti PO</button>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400">Nomor Surat Jalan (Delivery Note)</label>
                                <input
                                    type="text"
                                    value={deliveryNote}
                                    onChange={e => setDeliveryNote(e.target.value)}
                                    placeholder="Masukkan Nomor Surat Jalan"
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors text-xs"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400">Tanggal Diterima</label>
                                <input
                                    type="date"
                                    value={receivedDate}
                                    onChange={e => setReceivedDate(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors [color-scheme:dark] text-xs"
                                    required
                                />
                            </div>

                            <div className="bg-[#111116] border border-white/10 p-4 rounded-xl space-y-3 max-h-60 overflow-y-auto custom-scrollbar">
                                <p className="text-xs text-gray-500 font-bold uppercase mb-1">Kuantitas Diterima Aktual (Mendukung Penerimaan Parsial)</p>
                                {receiveItems.map((item) => (
                                    <div key={item.id} className="flex items-center justify-between gap-4 bg-[#1a1a20] p-2.5 rounded-lg border border-white/5">
                                        <div className="flex-1 min-w-0">
                                            <div className="text-xs font-bold text-white truncate">{item.name}</div>
                                            <div className="text-[10px] text-gray-500">Pesan: {item.orderedQty} • Harga: Rp {item.price.toLocaleString()}</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] text-gray-400">Diterima:</span>
                                            <input
                                                type="number"
                                                value={item.actualQty}
                                                onChange={e => handleReceiveItemQtyChange(item.id, Number(e.target.value))}
                                                className="w-16 bg-[#111116] border border-white/10 rounded-lg p-1.5 text-xs text-center text-white font-mono focus:outline-none focus:border-violet-500"
                                                min="0"
                                                max={item.orderedQty}
                                                required
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="pt-2 flex gap-3">
                                <button type="button" onClick={() => setIsReceiveOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all text-xs">Batal</button>
                                <button type="submit" disabled={isPending} className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-green-600/20 text-xs">
                                    {isPending ? "Memproses..." : "Buat Penerimaan"}
                                </button>
                            </div>
                        </>
                    )}
                </form>
            </Modal>

            {/* Create Invoice Modal */}
            <Modal isOpen={isInvoiceModalOpen} onClose={() => setIsInvoiceModalOpen(false)} title="Buat Invoice Resmi">
                <form onSubmit={handleCreateInvoiceSubmit} className="space-y-6">
                    <div className="bg-[#111116] p-1 rounded-lg border border-white/10 flex gap-1">
                        <button
                            type="button"
                            onClick={() => { setInvoiceCreationMode('FROM_RECEIVED_PO'); setSelectedSourcePoId(""); }}
                            className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${invoiceCreationMode === 'FROM_RECEIVED_PO' ? 'bg-emerald-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
                        >
                            Dari Penerimaan Selesai
                        </button>
                        <button
                            type="button"
                            onClick={() => { setInvoiceCreationMode('FROM_RAW_PO'); setSelectedSourcePoId(""); }}
                            className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${invoiceCreationMode === 'FROM_RAW_PO' ? 'bg-violet-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
                        >
                            Langsung Terima & Tagih
                        </button>
                        <button
                            type="button"
                            onClick={() => setInvoiceCreationMode('DIRECT')}
                            className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${invoiceCreationMode === 'DIRECT' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
                        >
                            Invoice Baru (Direct)
                        </button>
                    </div>

                    {invoiceCreationMode !== 'DIRECT' ? (
                        <>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400">Pilih Dokumen Asal</label>
                                <select
                                    value={selectedSourcePoId}
                                    onChange={e => setSelectedSourcePoId(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-xs"
                                    required
                                >
                                    <option value="">-- Pilih Dokumen --</option>
                                    {orders
                                        .filter(o => invoiceCreationMode === 'FROM_RECEIVED_PO' ? (o.status === 'RECEIVED' || o.status === 'PARTIAL_RECEIVED') : (o.status === 'PENDING' || o.status === 'ORDERED'))
                                        .map(o => (
                                            <option key={o.id} value={o.id}>
                                                PO: {o.id.slice(-6)} • {o.supplier?.name} (Rp {o.totalAmount.toLocaleString('id-ID')}) [{o.status}]
                                            </option>
                                        ))
                                    }
                                </select>
                                <p className="text-[10px] text-gray-500">
                                    {invoiceCreationMode === 'FROM_RECEIVED_PO' 
                                        ? "Pilihan ini HANYA menampilkan pesanan yang telah diterima gudang. Pembuatan invoice TIDAK menambah stok lagi (mencegah duplikasi)." 
                                        : "Pilihan ini menampilkan PO mentah. Sistem akan otomatis menerima pesanan, mencatat tagihan, DAN menambah stok inventaris."
                                    }
                                </p>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400">Nomor Tagihan / Referensi Invoice</label>
                                <input
                                    type="text"
                                    placeholder="Nomor Faktur / Referensi"
                                    value={invoiceNumber}
                                    onChange={e => setInvoiceNumber(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-xs"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400">Tanggal Faktur / Jatuh Tempo</label>
                                <input
                                    type="date"
                                    value={invoiceDate}
                                    onChange={e => setInvoiceDate(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-xs [color-scheme:dark]"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400">Catatan Invoice (Opsional)</label>
                                <textarea
                                    value={invoiceNotes}
                                    onChange={e => setInvoiceNotes(e.target.value)}
                                    placeholder="Catatan tambahan..."
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 h-16 resize-none text-xs"
                                />
                            </div>

                            <div className="pt-2 flex gap-3">
                                <button type="button" onClick={() => setIsInvoiceModalOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all text-xs">Batal</button>
                                <button type="submit" disabled={isPending} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-emerald-600/20 text-xs">
                                    {isPending ? "Memproses..." : "Buat Invoice"}
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-4 space-y-3">
                            <p className="text-xs text-gray-400">Anda akan diarahkan ke form pembuatan Order Baru dengan mode <strong>Direct Invoice</strong> aktif.</p>
                            <button type="submit" className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-lg shadow-blue-600/20">Lanjutkan ke Form Direct</button>
                        </div>
                    )}
                </form>
            </Modal>

            {/* Record Payment Modal */}
            <Modal isOpen={isPaymentOpen} onClose={() => setIsPaymentOpen(false)} title="Record Payment">
                {payingOrder && (
                    <form onSubmit={handleRecordPayment} className="space-y-6">
                        <div className="bg-violet-600/10 border border-violet-600/20 p-4 rounded-xl text-violet-400 text-sm">
                            <p>Recording payment for PO <strong>{payingOrder.id.slice(-6)}</strong> from <strong>{payingOrder.supplier?.name}</strong>.</p>
                            <p className="mt-1">Total Amount: <strong>Rp {payingOrder.totalAmount.toLocaleString('id-ID')}</strong></p>
                            <p>Already Paid: <strong>Rp {(payingOrder.totalPaid || 0).toLocaleString('id-ID')}</strong></p>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Payment Amount (Rp)</label>
                            <input
                                type="number"
                                value={paymentAmount}
                                onChange={e => setPaymentAmount(Number(e.target.value))}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors font-mono"
                                max={payingOrder.totalAmount - (payingOrder.totalPaid || 0)}
                                required
                            />
                            <p className="text-[10px] text-gray-500 italic">Sisa tagihan: Rp {(payingOrder.totalAmount - (payingOrder.totalPaid || 0)).toLocaleString('id-ID')}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Payment Method</label>
                                <select
                                    value={paymentMethod}
                                    onChange={e => setPaymentMethod(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                                >
                                    <option value="CASH">CASH (Kas Utama)</option>
                                    <option value="TRANSFER">BANK TRANSFER</option>
                                    <option value="DEBIT">DEBIT/CREDIT</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Payment Date</label>
                                <input
                                    type="date"
                                    value={paymentDate}
                                    onChange={e => setPaymentDate(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 [color-scheme:dark]"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Notes (Optional)</label>
                            <textarea
                                value={paymentNotes}
                                onChange={e => setPaymentNotes(e.target.value)}
                                placeholder="Payment reference or notes..."
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 h-20 resize-none transition-colors"
                            />
                        </div>

                        <div className="pt-4 flex gap-3">
                            <button type="button" onClick={() => setIsPaymentOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Cancel</button>
                            <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-violet-600/20">
                                {isPending ? "Recording..." : "Confirm Payment"}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* Order Detail Modal */}
            < Modal isOpen={isDetailOpen} onClose={() => setIsDetailOpen(false)
            } title={`Detail: ${selectedOrder?.id}`}>
                {selectedOrder && (
                    <div className="space-y-4">
                        <div className="bg-[#111116] border border-white/10 p-4 rounded-xl space-y-3">
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span className="text-gray-500 text-sm">Supplier</span>
                                <span className="font-bold text-white">{selectedOrder.supplier?.name}</span>
                            </div>
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span className="text-gray-500 text-sm">Date</span>
                                <span className="text-white">{new Date(selectedOrder.date).toLocaleDateString('id-ID')}</span>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4 border-b border-white/5 pb-2">
                                <div>
                                    <span className="text-gray-500 text-xs block mb-1 uppercase">Order Status</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getStatusColor(selectedOrder.status).replace('text-', 'border-').replace('/10', '/30')} ${getStatusColor(selectedOrder.status)}`}>{selectedOrder.status}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500 text-xs block mb-1 uppercase">Payment Status</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getStatusColor(selectedOrder.paymentStatus || 'UNPAID').replace('text-', 'border-').replace('/10', '/30')} ${getStatusColor(selectedOrder.paymentStatus || 'UNPAID')}`}>{selectedOrder.paymentStatus || 'UNPAID'}</span>
                                </div>
                            </div>

                            {selectedOrder.deliveryNote && (
                                <div className="flex justify-between border-b border-white/5 pb-2">
                                    <span className="text-gray-500 text-sm">Delivery Note</span>
                                    <span className="text-white font-mono">{selectedOrder.deliveryNote}</span>
                                </div>
                            )}

                            <div className="bg-[#0f0f13] border border-white/5 rounded-lg p-2 text-sm max-h-40 overflow-auto custom-scrollbar">
                                <p className="text-[10px] text-gray-500 uppercase font-bold mb-2">Order Items</p>
                                {selectedOrder.items?.map((item: any, i: number) => (
                                    <div key={i} className="flex justify-between border-b border-white/5 last:border-0 py-2">
                                        <span className="text-gray-300">{item.itemName} <span className="text-gray-500 text-xs">x{item.quantity}</span></span>
                                        <span className="font-mono text-white">Rp {(item.quantity * item.price).toLocaleString('id-ID')}</span>
                                    </div>
                                ))}
                            </div>

                            <div className="flex justify-between pt-2">
                                <span className="text-gray-400 font-bold">Total Amount</span>
                                <span className="font-bold font-mono text-white text-lg">Rp {selectedOrder.totalAmount.toLocaleString('id-ID')}</span>
                            </div>
                            
                            <div className="flex justify-between pt-1">
                                <span className="text-gray-500 text-sm">Total Paid</span>
                                <span className="font-bold font-mono text-emerald-400">Rp {(selectedOrder.totalPaid || 0).toLocaleString('id-ID')}</span>
                            </div>

                            <div className="flex justify-between border-t border-white/5 pt-2">
                                <span className="text-red-400 text-sm font-bold">Remaining Debt</span>
                                <span className="font-bold font-mono text-red-400">Rp {(selectedOrder.totalAmount - (selectedOrder.totalPaid || 0)).toLocaleString('id-ID')}</span>
                            </div>

                            {/* Payment History */}
                            {selectedOrder.payments?.length > 0 && (
                                <div className="mt-4 pt-4 border-t border-white/10">
                                    <p className="text-[10px] text-gray-500 uppercase font-bold mb-2">Payment History</p>
                                    <div className="space-y-2 max-h-32 overflow-auto custom-scrollbar">
                                        {selectedOrder.payments.map((p: any) => (
                                            <div key={p.id} className="bg-white/5 p-2 rounded-lg flex justify-between items-center text-xs">
                                                <div>
                                                    <div className="text-white font-bold">Rp {p.amount.toLocaleString('id-ID')}</div>
                                                    <div className="text-gray-500 text-[10px]">{new Date(p.date).toLocaleDateString('id-ID')} • {p.method}</div>
                                                </div>
                                                {p.notes && <div className="text-[9px] text-gray-400 max-w-[100px] truncate">{p.notes}</div>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Actions in Detail Modal */}
                            <div className="flex gap-2 pt-4">
                                <button onClick={handlePrint} className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2">
                                    <Printer size={18} /> Print PO
                                </button>
                                <button onClick={() => setIsDetailOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all">Close</button>
                            </div>
                        </div>
                    </div>
                )}
            </Modal >

            {/* Supplier Management Modal */}
            <Modal isOpen={isSupplierOpen} onClose={() => setIsSupplierOpen(false)} title="Manage Suppliers">
                <div className="space-y-6">
                    {/* Add New Supplier */}
                    <form onSubmit={handleCreateSupplier} className="bg-[#111116] p-4 rounded-xl border border-white/10 space-y-4">
                        <h4 className="font-bold text-white text-sm">Add New Supplier</h4>
                        <div className="grid grid-cols-2 gap-4">
                            <input
                                type="text"
                                placeholder="Supplier Name"
                                value={newSupplierName}
                                onChange={e => setNewSupplierName(e.target.value)}
                                className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500"
                                required
                            />
                            <input
                                type="text"
                                placeholder="Contact / Phone"
                                value={newSupplierContact}
                                onChange={e => setNewSupplierContact(e.target.value)}
                                className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500"
                            />
                        </div>
                        <input
                            type="text"
                            placeholder="Category (e.g. Beverages)"
                            value={newSupplierCategory}
                            onChange={e => setNewSupplierCategory(e.target.value)}
                            className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-violet-500"
                        />
                        <button type="submit" disabled={isPending} className="w-full py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold text-xs transition-all">
                            {isPending ? "Adding..." : "Add Supplier"}
                        </button>
                    </form>

                    {/* List Existing */}
                    <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                        <h4 className="font-bold text-gray-400 text-xs uppercase">Existing Suppliers</h4>
                        {suppliers.map(s => (
                            <div key={s.id} className="flex justify-between items-center bg-[#1a1a20] p-3 rounded-lg border border-white/5">
                                <div>
                                    <div className="font-bold text-white">{s.name}</div>
                                    <div className="text-xs text-gray-500">{s.contact} • {s.category}</div>
                                </div>
                                {/* <button className="text-gray-500 hover:text-white"><Edit size={14}/></button> */}
                            </div>
                        ))}
                    </div>
                </div>
            </Modal>

            {/* Printable Area (Hidden) */}
            {selectedOrder && (
                <div id="printable-po" className="hidden">
                    {/* Inline Styles for Printing */}
                    <div className="p-8 bg-white text-black font-sans">
                        <div className="flex justify-between items-start mb-8 border-b-2 border-black pb-4">
                            <div>
                                <h1 className="text-2xl font-bold uppercase tracking-wider">Purchase Order</h1>
                                <p className="text-sm">PO ID: {selectedOrder.id}</p>
                                <p className="text-sm">Date: {new Date(selectedOrder.date).toLocaleDateString('id-ID')}</p>
                            </div>
                            <div className="text-right">
                                <h2 className="font-bold text-xl">AA KARWIN</h2>
                                <p className="text-sm">Karaoke & Lounge</p>
                            </div>
                        </div>

                        <div className="mb-8">
                            <h3 className="font-bold border-b border-gray-300 mb-2 uppercase text-xs">Vendor / Supplier</h3>
                            <p className="font-bold text-lg">{selectedOrder.supplier?.name}</p>
                            <p>{selectedOrder.supplier?.contact}</p>
                            <p>{selectedOrder.supplier?.address}</p>
                        </div>

                        <table className="w-full text-sm mb-8">
                            <thead>
                                <tr className="border-b-2 border-black">
                                    <th className="text-left py-2">Item / Description</th>
                                    <th className="text-right py-2 w-20">Qty</th>
                                    <th className="text-right py-2 w-32">Unit Price</th>
                                    <th className="text-right py-2 w-32">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {selectedOrder.items?.map((item: any, i: number) => (
                                    <tr key={i} className="border-b border-gray-200">
                                        <td className="py-2">{item.itemName}</td>
                                        <td className="py-2 text-right">{item.quantity}</td>
                                        <td className="py-2 text-right">{item.price.toLocaleString()}</td>
                                        <td className="py-2 text-right font-bold">{(item.quantity * item.price).toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan={3} className="text-right py-4 font-bold uppercase">Total</td>
                                    <td className="text-right py-4 font-bold text-lg">Rp {selectedOrder.totalAmount.toLocaleString()}</td>
                                </tr>
                            </tfoot>
                        </table>

                        <div className="mb-12">
                            <h3 className="font-bold border-b border-gray-300 mb-2 uppercase text-xs">Notes</h3>
                            <p className="text-sm italic">{selectedOrder.notes || '-'}</p>
                        </div>

                        <div className="flex justify-between mt-20">
                            <div className="text-center">
                                <p className="mb-16">Prepared By,</p>
                                <p className="font-bold border-t border-black px-8 pt-2">Admin</p>
                            </div>
                            <div className="text-center">
                                <p className="mb-16">Approved By,</p>
                                <p className="font-bold border-t border-black px-8 pt-2">Manager</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Order/Invoice Modal */}
            <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit Order / Invoice">
                {editingOrder && (
                    <form onSubmit={handleUpdatePO} className="space-y-6">
                        <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl text-yellow-500 text-xs">
                            <p>Editing Order/Invoice <strong>{editingOrder.id?.slice(-6)}</strong>. Jika pesanan sudah memiliki status <strong>DELIVERED</strong>, penyesuaian jumlah atau harga barang akan otomatis menyelaraskan ulang stok inventaris Anda.</p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Supplier</label>
                                <select
                                    value={editSupplierId}
                                    onChange={e => setEditSupplierId(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors text-sm"
                                    required
                                >
                                    <option value="">Select Supplier</option>
                                    {suppliers.map(s => (
                                        <option key={s.id} value={s.id}>{s.name} ({s.category})</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-gray-400">Expected/Delivery Date</label>
                                <input
                                    type="date"
                                    value={editExpectedDate}
                                    onChange={e => setEditExpectedDate(e.target.value)}
                                    className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 transition-colors [color-scheme:dark] text-sm"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Nomor Surat Jalan / Referensi</label>
                            <input
                                type="text"
                                placeholder="Surat Jalan / Invoice Number"
                                value={editDeliveryNote}
                                onChange={e => setEditDeliveryNote(e.target.value)}
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 text-sm"
                            />
                        </div>

                        <div className="space-y-3">
                            <label className="text-sm font-bold text-gray-400">Items</label>
                            <div className="bg-[#111116] border border-white/10 p-4 rounded-xl space-y-3 max-h-60 overflow-y-auto custom-scrollbar">
                                {editItems.map((item, idx) => (
                                    <div key={idx} className="flex gap-2 items-start">
                                        <div className="flex-1 space-y-1">
                                            <select
                                                value={item.productId || ""}
                                                onChange={e => handleEditItemRow(idx, 'productId', e.target.value)}
                                                className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-violet-500"
                                            >
                                                <option value="">Select Product (Inventory)</option>
                                                {products.map(p => (
                                                    <option key={p.id} value={p.id}>{p.name} (Stock: {p.stock})</option>
                                                ))}
                                            </select>
                                            <input
                                                type="text"
                                                placeholder="Item name"
                                                value={item.name}
                                                onChange={e => handleEditItemRow(idx, 'name', e.target.value)}
                                                className="w-full bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-violet-500"
                                                required
                                            />
                                        </div>
                                        <input
                                            type="number"
                                            placeholder="Qty"
                                            value={item.qty}
                                            onChange={e => handleEditItemRow(idx, 'qty', e.target.value)}
                                            className="w-16 bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-xs h-10 text-white focus:outline-none focus:border-violet-500"
                                            min="1"
                                        />
                                        <input
                                            type="number"
                                            placeholder="Price"
                                            value={item.price}
                                            onChange={e => handleEditItemRow(idx, 'price', e.target.value)}
                                            className="w-24 bg-[#1a1a20] border border-white/10 rounded-lg p-2 text-xs h-10 text-white focus:outline-none focus:border-violet-500"
                                            min="0"
                                        />
                                        <button type="button" onClick={() => removeEditItemRow(idx)} className="text-red-400 hover:text-red-300 p-2 mt-1">
                                            <X size={16} />
                                        </button>
                                    </div>
                                ))}
                                <button type="button" onClick={addEditItemRow} className="text-xs text-yellow-500 hover:text-yellow-400 font-bold flex items-center gap-1 transition-colors">
                                    <Plus size={12} /> Add Item
                                </button>
                            </div>
                        </div>

                        <div className="flex justify-between items-center bg-[#111116] border border-white/5 p-3 rounded-xl font-mono text-sm">
                            <span className="text-gray-400">Total Amount</span>
                            <span className="text-white font-bold">Rp {editTotal.toLocaleString('id-ID')}</span>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Notes</label>
                            <textarea
                                value={editNotes}
                                onChange={e => setEditNotes(e.target.value)}
                                placeholder="Notes..."
                                className="w-full bg-[#111116] border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500 h-16 resize-none transition-colors text-sm"
                            />
                        </div>

                        <div className="pt-2 flex gap-3">
                            <button type="button" onClick={() => setIsEditOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-bold transition-all text-sm">Cancel</button>
                            <button type="submit" disabled={isPending} className="flex-1 py-3 bg-yellow-600 hover:bg-yellow-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-yellow-600/20 text-sm">
                                {isPending ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    );
}

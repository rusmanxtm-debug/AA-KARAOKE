import { useState, useEffect } from "react";
import type { Member, PackageChoiceGroup, Promo } from "@/types/kasir";
import { searchMembers } from "@/app/actions/members";
import { parsePackageChoices } from "@/app/(dashboard)/kasir/utils/parsePackageChoices";

export function useCheckinState(promos: Promo[]) {
    const [guestName, setGuestName] = useState("");
    const [selectedDuration, setSelectedDuration] = useState(1);
    const [selectedCheckinPromo, setSelectedCheckinPromo] = useState("");
    
    // Member search
    const [selectedMember, setSelectedMember] = useState<Member | null>(null);
    const [memberSearch, setMemberSearch] = useState("");
    const [memberResults, setMemberResults] = useState<Member[]>([]);
    
    // Package choices
    const [selectedPackageItems, setSelectedPackageItems] = useState<{ productId: number; qty: number }[]>([]);
    const [packageChoiceGroups, setPackageChoiceGroups] = useState<PackageChoiceGroup[]>([]);
    const [isPackageChoiceOpen, setIsPackageChoiceOpen] = useState(false);

    useEffect(() => {
        if (memberSearch.length < 2) { setMemberResults([]); return; }
        const timer = setTimeout(async () => {
            const results = await searchMembers(memberSearch);
            setMemberResults(results as Member[]);
        }, 300);
        return () => clearTimeout(timer);
    }, [memberSearch]);

    const handlePromoChange = (promoIdStr: string) => {
        setSelectedCheckinPromo(promoIdStr);
        setSelectedPackageItems([]);
        setPackageChoiceGroups([]);
        setIsPackageChoiceOpen(false);

        if (!promoIdStr) return;
        const promo = promos.find((p) => p.id === parseInt(promoIdStr));
        if (!promo) return;

        if (promo.packageDuration && promo.packageDuration > 0) {
            setSelectedDuration(promo.packageDuration);
        }

        if (promo.packageChoices) {
            const groups = parsePackageChoices(promo.packageChoices);
            if (groups.length > 0) {
                setPackageChoiceGroups(groups as any);
                setIsPackageChoiceOpen(true);
            }
        }
    };

    const handleSelectMember = (member: Member) => {
        setSelectedMember(member);
        setGuestName(member.name);
        setMemberSearch("");
        setMemberResults([]);
    };

    const resetCheckinState = () => {
        setGuestName("");
        setSelectedDuration(1);
        setSelectedCheckinPromo("");
        setSelectedMember(null);
        setMemberSearch("");
        setMemberResults([]);
        setSelectedPackageItems([]);
        setPackageChoiceGroups([]);
        setIsPackageChoiceOpen(false);
    };

    return {
        guestName, setGuestName,
        selectedDuration, setSelectedDuration,
        selectedCheckinPromo, setSelectedCheckinPromo,
        selectedMember, setSelectedMember,
        memberSearch, setMemberSearch,
        memberResults, setMemberResults,
        selectedPackageItems, setSelectedPackageItems,
        packageChoiceGroups, setPackageChoiceGroups,
        isPackageChoiceOpen, setIsPackageChoiceOpen,
        handlePromoChange,
        handleSelectMember,
        resetCheckinState
    };
}

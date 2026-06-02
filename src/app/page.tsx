import AppProvider from "@/components/AppProvider";
import Sidebar from "@/components/Sidebar";
import ChatCanvas from "@/components/ChatCanvas";

export default function Home() {
  return (
    <AppProvider>
      <div className="flex h-screen overflow-hidden bg-zinc-950">
        <Sidebar />
        <ChatCanvas />
      </div>
    </AppProvider>
  );
}

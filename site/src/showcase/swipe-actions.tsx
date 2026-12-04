import {
  AnimatePresenceList,
  createMotionValue,
  motion,
} from "@risinghq/solid-motion";
import { createSignal } from "solid-js";

import "./swipe-actions.css";

const messages = [
  { id: "1", from: "Ana", text: "The photos from Saturday" },
  { id: "2", from: "Bruno", text: "Can we move the call to four?" },
  { id: "3", from: "Carla", text: "Your table is booked" },
  { id: "4", from: "Diego", text: "Notes from this morning" },
];

const open = -88;

export default function SwipeActions() {
  const [inbox, setInbox] = createSignal(messages);
  const remove = (id: string) =>
    setInbox((list) => list.filter((message) => message.id !== id));

  return (
    <ul class="inbox">
      <AnimatePresenceList
        each={inbox()}
        getKey={(message) => message.id}
        mode="popLayout"
      >
        {(message) => {
          const x = createMotionValue(0);

          return (
            <motion.li
              class="inbox-row"
              layout
              exit={{ opacity: 0, x: -320 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0 }}
            >
              <button
                type="button"
                onFocus={() => x.set(open)}
                onBlur={() => x.set(0)}
                onClick={() => remove(message().id)}
              >
                Delete
              </button>
              <motion.div
                class="inbox-message"
                style={{ x }}
                drag="x"
                dragConstraints={{ left: open, right: 0 }}
                dragElastic={{ left: 0.3, right: 0 }}
                dragTransition={{
                  power: 0.3,
                  timeConstant: 90,
                  modifyTarget: (end) => (end < open / 2 ? open : 0),
                }}
              >
                <strong>{message().from}</strong>
                {message().text}
              </motion.div>
            </motion.li>
          );
        }}
      </AnimatePresenceList>
    </ul>
  );
}

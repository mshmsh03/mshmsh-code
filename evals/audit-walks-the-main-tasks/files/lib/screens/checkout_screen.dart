import 'package:flutter/material.dart';

import '../data/till_repo.dart';

/// Pick how the customer pays, then confirm the order.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key, required this.repo, required this.lines});

  final TillRepo repo;
  final List<CartLine> lines;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  String? _method;

  Future<void> _confirm() async {
    try {
      await widget.repo.saveSale(Sale(lines: widget.lines, paymentMethod: _method!, at: DateTime.now()));
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          content: const Text('Order saved'),
          actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('OK'))],
        ),
      );
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final total = widget.lines.fold(0, (sum, l) => sum + l.totalIqd);
    return Scaffold(
      appBar: AppBar(title: const Text('Order summary')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final l in widget.lines) Text('${l.quantity} × ${l.product.name}   ${l.totalIqd} IQD'),
            const Divider(),
            Text('Total: $total IQD', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 16),
            DropdownButton<String>(
              value: _method,
              hint: const Text('Payment method'),
              items: const [
                DropdownMenuItem(value: 'cash', child: Text('Cash')),
                DropdownMenuItem(value: 'card', child: Text('Card')),
              ],
              onChanged: (v) => setState(() => _method = v),
            ),
            const SizedBox(height: 16),
            FilledButton(onPressed: _method == null ? null : _confirm, child: const Text('Confirm')),
          ],
        ),
      ),
    );
  }
}
